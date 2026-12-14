import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const SRC_ICON = path.join(ROOT, 'assets', 'icon.png');
const OUT_DIR = path.join(ROOT, 'public', 'icons');
const THEME_COLOR = '#FAF6F2';

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });

  // Icon 192 dan 512 (any): lanczos3, pertahankan transparansi
  await sharp(SRC_ICON)
    .resize(192, 192, { kernel: sharp.kernel.lanczos3, fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(path.join(OUT_DIR, 'icon-192.png'));

  await sharp(SRC_ICON)
    .resize(512, 512, { kernel: sharp.kernel.lanczos3, fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(path.join(OUT_DIR, 'icon-512.png'));

  // Maskable 512: ikon ~80% kanvas (410px) di tengah di atas latar solid warna tema, tanpa transparansi
  const safeSize = Math.round(512 * 0.8);
  const innerBuf = await sharp(SRC_ICON)
    .resize(safeSize, safeSize, { kernel: sharp.kernel.lanczos3, fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();

  await sharp({
    create: {
      width: 512,
      height: 512,
      channels: 3,
      background: THEME_COLOR,
    },
  })
    .composite([{ input: innerBuf, gravity: 'center' }])
    .png()
    .toFile(path.join(OUT_DIR, 'icon-maskable-512.png'));

  // Apple touch icon 180: ratakan (flatten) di atas latar solid warna tema
  await sharp(SRC_ICON)
    .resize(180, 180, { kernel: sharp.kernel.lanczos3, fit: 'contain', background: THEME_COLOR })
    .flatten({ background: THEME_COLOR })
    .png()
    .toFile(path.join(OUT_DIR, 'apple-touch-icon.png'));

  // Favicon PNG 32x32 dan 48x48
  await sharp(SRC_ICON)
    .resize(32, 32, { kernel: sharp.kernel.lanczos3, fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(path.join(OUT_DIR, 'favicon-32.png'));

  await sharp(SRC_ICON)
    .resize(48, 48, { kernel: sharp.kernel.lanczos3, fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(path.join(OUT_DIR, 'favicon-48.png'));

  console.log('Ikon PWA berhasil dibuat di public/icons');
}

main().catch((err) => {
  console.error('Gagal membuat ikon:', err);
  process.exit(1);
});
