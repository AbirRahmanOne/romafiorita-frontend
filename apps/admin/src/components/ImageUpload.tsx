import { useRef, useState } from 'react';
import { adminApi } from '@/lib/api';

const ACCEPT = ['image/jpeg', 'image/png', 'image/webp'];

/**
 * Pick an image → sign → PUT straight to S3/R2 → report back the public URL.
 * Shows a local preview of the chosen file immediately while the upload runs.
 */
export function ImageUpload({
  value,
  onUploaded,
  className = '',
}: {
  value?: string;
  onUploaded: (url: string) => void;
  className?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | undefined>(value);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ACCEPT.includes(file.type)) {
      setError('JPG, PNG or WebP only.');
      return;
    }
    setError('');
    setBusy(true);
    setPreview(URL.createObjectURL(file)); // instant local preview of the real file
    try {
      onUploaded(await adminApi.uploadImage(file));
    } catch {
      setError('Upload failed — try again.');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      {preview ? (
        <img
          src={preview}
          alt=""
          className="h-16 w-16 rounded-lg border border-card object-cover"
        />
      ) : (
        <div className="grid h-16 w-16 place-items-center rounded-lg border border-dashed border-card text-xs text-muted">
          No image
        </div>
      )}
      <div className="flex flex-col gap-1">
        <label className="btn btn-secondary h-9 cursor-pointer text-xs">
          {busy ? 'Uploading…' : preview ? 'Replace image' : 'Upload image'}
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT.join(',')}
            className="hidden"
            disabled={busy}
            onChange={onPick}
          />
        </label>
        {error ? <span className="text-xs text-[#b91c1c]">{error}</span> : null}
      </div>
    </div>
  );
}
