import { useState } from 'react';
import { api, photoUrl } from '../data/api.ts';
import { preparePhoto } from '../data/photo.ts';

interface PhotoFieldProps {
  photoId: string | null;
  onChange(photoId: string | null): void;
}

export function PhotoField({ photoId, onChange }: PhotoFieldProps) {
  const [isUploading, setIsUploading] = useState(false);
  /** The photo that couldn't be uploaded, kept so it can be tried again. */
  const [failure, setFailure] = useState<{ file: File; message: string } | null>(null);

  const upload = async (file: File) => {
    setIsUploading(true);
    setFailure(null);
    try {
      const { id } = await api.uploadPhoto(await preparePhoto(file));
      onChange(id);
    } catch (error) {
      setFailure({ file, message: (error as Error).message });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="field">
      <span className="field-label">Photo</span>
      {photoId && (
        <a href={photoUrl(photoId)} target="_blank" rel="noreferrer" title="Open full size">
          <img className="details-photo" src={photoUrl(photoId)} alt="The tile’s photo" />
        </a>
      )}
      <div className="button-row">
        <label className="button file-button">
          {isUploading ? 'Uploading…' : photoId ? 'Replace photo' : 'Choose a photo'}
          <input
            type="file"
            accept="image/*"
            disabled={isUploading}
            onChange={(event) => {
              const file = event.target.files?.[0];
              // Cleared so that choosing the same file again still counts as a change.
              event.target.value = '';
              if (file) void upload(file);
            }}
          />
        </label>
        {photoId && (
          <button type="button" className="button" onClick={() => onChange(null)}>
            Remove photo
          </button>
        )}
      </div>
      {failure && (
        <p className="problem" role="alert">
          The photo wasn’t saved. {failure.message}{' '}
          <button type="button" className="text-button" onClick={() => void upload(failure.file)}>
            Try again
          </button>
        </p>
      )}
    </div>
  );
}
