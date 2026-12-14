const MAX_INPUT_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_SIDE_PX = 600;
const COMPRESS_QUALITY = 0.8;

export class ImageValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImageValidationError';
  }
}

function loadImageElement(srcUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new ImageValidationError('File gambar tidak dapat dibaca atau rusak.'));
    img.src = srcUrl;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

/**
 * Mengompres gambar sampul di sisi klien lewat canvas (sisi terpanjang maks 600px,
 * format WebP atau fallback JPEG kualitas ~0.8) menjadi Blob siap simpan di IndexedDB.
 */
export async function compressCoverImage(file: File): Promise<Blob> {
  if (!file || !file.type.startsWith('image/')) {
    throw new ImageValidationError(
      'Format file tidak didukung. Pilih file gambar (JPG, PNG, atau WebP).'
    );
  }

  if (file.size > MAX_INPUT_BYTES) {
    throw new ImageValidationError(
      'Ukuran gambar terlalu besar (maksimal 15 MB). Pilih gambar yang lebih kecil.'
    );
  }

  const tempUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(tempUrl);
    const { naturalWidth, naturalHeight } = img;
    if (naturalWidth <= 0 || naturalHeight <= 0) {
      throw new ImageValidationError('Dimensi gambar tidak valid.');
    }

    const scale = Math.min(1, MAX_SIDE_PX / Math.max(naturalWidth, naturalHeight));
    const width = Math.max(1, Math.round(naturalWidth * scale));
    const height = Math.max(1, Math.round(naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new ImageValidationError('Gagal menyiapkan kanvas pemrosesan gambar.');
    }

    ctx.drawImage(img, 0, 0, width, height);

    let blob = await canvasToBlob(canvas, 'image/webp', COMPRESS_QUALITY);
    if (!blob || blob.type !== 'image/webp') {
      blob = await canvasToBlob(canvas, 'image/jpeg', COMPRESS_QUALITY);
    }

    if (!blob) {
      throw new ImageValidationError('Gagal mengompres gambar sampul.');
    }

    return blob;
  } finally {
    URL.revokeObjectURL(tempUrl);
  }
}

const activeObjectUrls = new Set<string>();

export function createManagedObjectUrl(blob: Blob): string {
  const url = URL.createObjectURL(blob);
  activeObjectUrls.add(url);
  return url;
}

export function revokeManagedObjectUrl(url: string | null | undefined): void {
  if (!url) return;
  if (activeObjectUrls.has(url)) {
    URL.revokeObjectURL(url);
    activeObjectUrls.delete(url);
  }
}

export function revokeAllManagedObjectUrls(): void {
  for (const url of activeObjectUrls) {
    URL.revokeObjectURL(url);
  }
  activeObjectUrls.clear();
}
