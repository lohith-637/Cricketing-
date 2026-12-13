import React, { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, X, ZoomIn } from 'lucide-react';
import { processGalleryImage } from '../utils/imageProcessor';

interface AvatarUploadModalProps {
  isOpen: boolean;
  subjectName: string;
  currentPhotoUrl?: string;
  onClose: () => void;
  onSave: (photoDataUrl: string) => Promise<void>;
}

export const AvatarUploadModal: React.FC<AvatarUploadModalProps> = ({
  isOpen,
  subjectName,
  currentPhotoUrl,
  onClose,
  onSave,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [previewUrl, setPreviewUrl] = useState<string>(currentPhotoUrl || '');
  const [sizeBytes, setSizeBytes] = useState<number>(0);
  const [processing, setProcessing] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  useEffect(() => {
    if (isOpen) {
      setSelectedFile(null);
      setZoom(1);
      setPreviewUrl(currentPhotoUrl || '');
      setSizeBytes(0);
      setError('');
    }
  }, [isOpen, currentPhotoUrl]);

  useEffect(() => {
    let active = true;
    if (!selectedFile) return;

    const run = async () => {
      setProcessing(true);
      setError('');
      try {
        const processed = await processGalleryImage(selectedFile, { size: 192, zoom });
        if (active) {
          setPreviewUrl(processed.dataUrl);
          setSizeBytes(processed.sizeBytes);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to process image.');
        }
      } finally {
        if (active) setProcessing(false);
      }
    };

    void run();
    return () => {
      active = false;
    };
  }, [selectedFile, zoom]);

  if (!isOpen) return null;

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setSelectedFile(file);
    }
  };

  const handleConfirm = async () => {
    if (!previewUrl || !selectedFile) {
      setError('Choose a photo from your device gallery first.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave(previewUrl);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save profile photo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="avatar-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="avatar-modal-title" className="text-base font-semibold text-slate-900">
              Update Profile Picture
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">{subjectName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close photo uploader"
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex flex-col items-center">
            <div className="w-36 h-36 rounded-full border border-slate-200 bg-slate-100 overflow-hidden flex items-center justify-center">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt={`${subjectName} profile preview`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <Camera className="w-10 h-10 text-slate-400" />
              )}
            </div>

            {selectedFile && sizeBytes > 0 && (
              <p className="text-xs text-slate-500 font-mono tabular-nums mt-2.5">
                192 × 192 px · {(sizeBytes / 1024).toFixed(1)} KB
              </p>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium text-slate-800 bg-slate-50 border border-dashed border-slate-300 rounded-lg hover:bg-slate-100 hover:border-slate-400 transition-colors"
          >
            <ImagePlus className="w-4 h-4 text-emerald-700" />
            <span>{selectedFile ? 'Choose Another Gallery Photo' : 'Choose Photo from Device Gallery'}</span>
          </button>

          {selectedFile && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <ZoomIn className="w-3.5 h-3.5" />
                  Crop Zoom
                </span>
                <span className="font-mono tabular-nums">{zoom.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={1}
                max={2.4}
                step={0.1}
                value={zoom}
                onChange={(e) => setZoom(parseFloat(e.target.value))}
                className="w-full accent-emerald-600 cursor-pointer"
              />
            </div>
          )}

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 px-6 py-4 bg-slate-50 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 bg-white rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!selectedFile || processing || saving}
            onClick={handleConfirm}
            className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            {saving ? 'Saving Photo...' : processing ? 'Processing...' : 'Save Profile Photo'}
          </button>
        </div>
      </div>
    </div>
  );
};
