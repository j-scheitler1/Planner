/** Large enough to look sharp in the details, small enough to keep boards quick. */
const MAX_PHOTO_SIDE = 1_600;
const JPEG_QUALITY = 0.85;

/** Shrinks a photo and converts it to JPEG, which also removes where it was taken. */
export async function preparePhoto(file: File): Promise<Blob> {
  const image = await createImageBitmap(file).catch(() => {
    throw new Error('This browser can’t open that photo. Try a JPEG or PNG.');
  });
  const scale = Math.min(1, MAX_PHOTO_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext('2d')!;
  // JPEG has no transparency, which would otherwise turn black.
  context.fillStyle = 'white';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('That photo couldn’t be prepared.'))),
      'image/jpeg',
      JPEG_QUALITY,
    );
  });
}
