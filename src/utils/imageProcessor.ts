import { SCHEMA_LIMITS } from '../types/tournament';

export interface ProcessedAvatarResult {
  dataUrl: string;
  sizeBytes: number;
  width: number;
  height: number;
}

/**
 * Reads an image selected from the device gallery, center-crops it to a crisp square,
 * applies optional zoom & offset, and compresses to JPEG strictly within Firestore's
 * compact avatar limit (<= 65,000 characters).
 */
export async function processGalleryImage(
  file: File,
  options?: { size?: number; zoom?: number }
): Promise<ProcessedAvatarResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file from your gallery.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Selected image exceeds 15 MB. Please pick a smaller photo.');
  }

  const targetSize = options?.size ?? 192;
  const zoom = Math.max(1, Math.min(2.5, options?.zoom ?? 1));
  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('Could not decode the selected image.'));
      element.src = objectUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = targetSize;
    canvas.height = targetSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Image processing canvas is unavailable.');
    }

    const baseSquare = Math.min(img.naturalWidth, img.naturalHeight);
    const cropSize = baseSquare / zoom;
    const sx = (img.naturalWidth - cropSize) / 2;
    const sy = (img.naturalHeight - cropSize) / 2;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetSize, targetSize);
    ctx.drawImage(img, sx, sy, cropSize, cropSize, 0, 0, targetSize, targetSize);

    let quality = 0.82;
    let dataUrl = canvas.toDataURL('image/jpeg', quality);

    while (dataUrl.length > SCHEMA_LIMITS.PHOTO_DATA_URL_MAX && quality > 0.32) {
      quality = Number((quality - 0.1).toFixed(2));
      dataUrl = canvas.toDataURL('image/jpeg', quality);
    }

    if (dataUrl.length > SCHEMA_LIMITS.PHOTO_DATA_URL_MAX) {
      const smallCanvas = document.createElement('canvas');
      smallCanvas.width = 128;
      smallCanvas.height = 128;
      const smallCtx = smallCanvas.getContext('2d');
      if (smallCtx) {
        smallCtx.drawImage(canvas, 0, 0, 128, 128);
        dataUrl = smallCanvas.toDataURL('image/jpeg', 0.65);
      }
    }

    if (dataUrl.length > SCHEMA_LIMITS.PHOTO_DATA_URL_MAX) {
      throw new Error('Image could not be compressed small enough. Please choose another photo.');
    }

    return {
      dataUrl,
      sizeBytes: Math.round((dataUrl.length * 3) / 4),
      width: targetSize,
      height: targetSize,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
