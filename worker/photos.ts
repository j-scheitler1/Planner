import type { Environment } from './environment.ts';
import { RequestError } from './requestError.ts';

const JPEG_SIGNATURE = [0xff, 0xd8, 0xff];
const JPEG_TYPE = { httpMetadata: { contentType: 'image/jpeg' } };

type PhotoStorage = Pick<Environment, 'PHOTOS' | 'BACKUPS'>;

/** The browser converts every photo to JPEG before uploading, so nothing else is accepted. */
export async function savePhoto(storage: PhotoStorage, content: ArrayBuffer): Promise<string> {
  const start = new Uint8Array(content.slice(0, JPEG_SIGNATURE.length));
  if (!JPEG_SIGNATURE.every((byte, index) => start[index] === byte)) {
    throw new RequestError(400, 'The photo must be a JPEG image.');
  }
  const id = crypto.randomUUID();
  // Photos never change once saved, so backing up each one here covers it for good.
  await storage.BACKUPS.put(`photos/${id}`, content, JPEG_TYPE);
  await storage.PHOTOS.put(id, content, JPEG_TYPE);
  return id;
}

/** Falls back to the backup copy, so photos survive losing the main bucket. */
export async function readPhoto(storage: PhotoStorage, id: string): Promise<Response> {
  const photo = (await storage.PHOTOS.get(id)) ?? (await storage.BACKUPS.get(`photos/${id}`));
  if (!photo) throw new RequestError(404, 'No such photo.');
  return new Response(photo.body, {
    headers: {
      'Content-Type': 'image/jpeg',
      'Cache-Control': 'private, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
