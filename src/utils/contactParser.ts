import { ImportedContact, SCHEMA_LIMITS } from '../types/tournament';

interface BrowserContactEntry {
  name?: string[];
  email?: string[];
  tel?: string[];
  icon?: Blob[];
}

interface ContactsManagerApi {
  select: (
    properties: Array<'name' | 'email' | 'tel' | 'icon'>,
    options?: { multiple?: boolean }
  ) => Promise<BrowserContactEntry[]>;
  getProperties?: () => Promise<string[]>;
}

declare global {
  interface Navigator {
    contacts?: ContactsManagerApi;
  }
}

export function isNativeContactPickerSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof window !== 'undefined' &&
    'contacts' in navigator &&
    typeof navigator.contacts?.select === 'function'
  );
}

function sanitizeText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

function makeContactId(idx: number): string {
  return `ct_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
}

async function blobToCompactDataUrl(blob: Blob): Promise<string | undefined> {
  if (!blob.type.startsWith('image/')) return undefined;
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      if (res.startsWith('data:image/') && res.length <= SCHEMA_LIMITS.PHOTO_DATA_URL_MAX) {
        resolve(res);
      } else {
        resolve(undefined);
      }
    };
    reader.onerror = () => resolve(undefined);
    reader.readAsDataURL(blob);
  });
}

/**
 * Invokes the native device Contact Picker API (supported on Android Chrome, mobile WebViews, etc.).
 */
export async function pickFromNativeDeviceContacts(): Promise<ImportedContact[]> {
  if (!isNativeContactPickerSupported() || !navigator.contacts) {
    throw new Error('Native device Contact Picker is not available in this browser.');
  }

  const supportedProps = navigator.contacts.getProperties
    ? await navigator.contacts.getProperties()
    : ['name', 'email', 'tel'];

  const requested: Array<'name' | 'email' | 'tel' | 'icon'> = [];
  if (supportedProps.includes('name')) requested.push('name');
  if (supportedProps.includes('tel')) requested.push('tel');
  if (supportedProps.includes('email')) requested.push('email');
  if (supportedProps.includes('icon')) requested.push('icon');

  const rawContacts = await navigator.contacts.select(
    requested.length > 0 ? requested : ['name', 'tel', 'email'],
    { multiple: true }
  );

  const results: ImportedContact[] = [];
  for (let i = 0; i < rawContacts.length; i += 1) {
    const entry = rawContacts[i];
    const displayName = sanitizeText(entry.name?.[0] ?? '', SCHEMA_LIMITS.DISPLAY_NAME_MAX);
    const phone = sanitizeText(entry.tel?.[0] ?? '', SCHEMA_LIMITS.PHONE_MAX);
    const email = sanitizeText(entry.email?.[0] ?? '', SCHEMA_LIMITS.EMAIL_MAX);
    const iconBlob = entry.icon?.[0];
    const photoDataUrl = iconBlob ? await blobToCompactDataUrl(iconBlob) : undefined;

    if (!displayName && !phone && !email) continue;
    results.push({
      id: makeContactId(i),
      displayName: displayName || email.split('@')[0] || phone,
      phone,
      email,
      selected: true,
      jerseyNumber: '',
      position: '',
      photoDataUrl,
    });
  }

  return results;
}

/**
 * Parses exported device contacts from vCard (.vcf) or CSV (.csv) files.
 */
export async function parseContactsFile(file: File): Promise<ImportedContact[]> {
  const text = await file.text();
  const lowerName = file.name.toLowerCase();

  if (lowerName.endsWith('.vcf') || text.includes('BEGIN:VCARD')) {
    return parseVCardText(text);
  }
  return parseCsvContactsText(text);
}

function parseVCardText(raw: string): ImportedContact[] {
  // Unfold RFC 6350 folded lines
  const unfolded = raw.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '');
  const cards = unfolded.split(/BEGIN:VCARD/i).slice(1);
  const contacts: ImportedContact[] = [];

  cards.forEach((card, index) => {
    const lines = card.split(/\r?\n/);
    let fullName = '';
    let structuredName = '';
    let phone = '';
    let email = '';

    for (const line of lines) {
      if (!line || line.toUpperCase().startsWith('END:VCARD')) continue;
      const colonIdx = line.indexOf(':');
      if (colonIdx === -1) continue;
      const header = line.slice(0, colonIdx).toUpperCase();
      const value = line.slice(colonIdx + 1).trim();

      if (header === 'FN' || header.startsWith('FN;')) {
        if (!fullName) fullName = value;
      } else if (header === 'N' || header.startsWith('N;')) {
        const parts = value.split(';').map((p) => p.trim()).filter(Boolean);
        if (parts.length >= 2) {
          structuredName = `${parts[1]} ${parts[0]}`.trim();
        } else if (parts.length === 1) {
          structuredName = parts[0];
        }
      } else if (header === 'TEL' || header.startsWith('TEL;')) {
        if (!phone) phone = value;
      } else if (header === 'EMAIL' || header.startsWith('EMAIL;')) {
        if (!email) email = value;
      }
    }

    const displayName = sanitizeText(fullName || structuredName, SCHEMA_LIMITS.DISPLAY_NAME_MAX);
    const cleanPhone = sanitizeText(phone, SCHEMA_LIMITS.PHONE_MAX);
    const cleanEmail = sanitizeText(email, SCHEMA_LIMITS.EMAIL_MAX);

    if (displayName || cleanPhone || cleanEmail) {
      contacts.push({
        id: makeContactId(index),
        displayName: displayName || cleanEmail.split('@')[0] || cleanPhone,
        phone: cleanPhone,
        email: cleanEmail,
        selected: true,
        jerseyNumber: '',
        position: '',
      });
    }
  });

  return contacts;
}

function splitCsvRow(row: string): string[] {
  const result: string[] = [];
  let current = '';
  let insideQuotes = false;

  for (let i = 0; i < row.length; i += 1) {
    const ch = row[i];
    if (ch === '"') {
      if (insideQuotes && row[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (ch === ',' && !insideQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseCsvContactsText(raw: string): ImportedContact[] {
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return [];

  const headers = splitCsvRow(lines[0]).map((h) => h.toLowerCase());
  const nameIdx = headers.findIndex((h) => h.includes('name') || h === 'first name');
  const lastNameIdx = headers.findIndex((h) => h === 'last name' || h === 'family name');
  const phoneIdx = headers.findIndex((h) => h.includes('phone') || h.includes('tel') || h.includes('mobile'));
  const emailIdx = headers.findIndex((h) => h.includes('mail'));

  const hasHeader = nameIdx !== -1 || phoneIdx !== -1 || emailIdx !== -1;
  const startRow = hasHeader ? 1 : 0;
  const contacts: ImportedContact[] = [];

  for (let i = startRow; i < lines.length; i += 1) {
    const cols = splitCsvRow(lines[i]);
    let displayName = '';
    let phone = '';
    let email = '';

    if (hasHeader) {
      const first = nameIdx >= 0 ? cols[nameIdx] ?? '' : '';
      const last = lastNameIdx >= 0 && lastNameIdx !== nameIdx ? cols[lastNameIdx] ?? '' : '';
      displayName = `${first} ${last}`.trim();
      phone = phoneIdx >= 0 ? cols[phoneIdx] ?? '' : '';
      email = emailIdx >= 0 ? cols[emailIdx] ?? '' : '';
    } else {
      displayName = cols[0] ?? '';
      phone = cols[1] ?? '';
      email = cols[2] ?? '';
    }

    const cleanName = sanitizeText(displayName, SCHEMA_LIMITS.DISPLAY_NAME_MAX);
    const cleanPhone = sanitizeText(phone, SCHEMA_LIMITS.PHONE_MAX);
    const cleanEmail = sanitizeText(email, SCHEMA_LIMITS.EMAIL_MAX);

    if (cleanName || cleanPhone || cleanEmail) {
      contacts.push({
        id: makeContactId(i),
        displayName: cleanName || cleanEmail.split('@')[0] || cleanPhone,
        phone: cleanPhone,
        email: cleanEmail,
        selected: true,
        jerseyNumber: '',
        position: '',
      });
    }
  }

  return contacts;
}
