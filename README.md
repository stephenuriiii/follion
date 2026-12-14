# bookqu

Aplikasi catatan bacaan pribadi berbasis PWA yang ringan dan berjalan offline.

## Fitur Utama

- Pencatatan daftar buku dengan status Want to Read, Reading, Paused, dan Read.
- Pencatatan log progres bacaan harian berdasarkan halaman atau persentase beserta penghitungan streak.
- Penyimpanan catatan dan kutipan per buku.
- Statistik bacaan dan target tahunan.
- Dukungan ekspor data ke Excel dan cadangan lokal.
- Dapat dipasang sebagai aplikasi mandiri (PWA) dan bekerja tanpa koneksi internet.

## Teknologi

- React 19 dan TypeScript
- Vite 6 dan Tailwind CSS v4
- IndexedDB untuk penyimpanan lokal
- GSAP 3 untuk transisi splash
- Lucide React untuk ikon
- SheetJS (xlsx) untuk ekspor data

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Perintah build produksi dan pratinjau lokal:

```bash
npm run build
npm run preview
```

## Penyimpanan Data

Seluruh data buku, sampul, log progres, catatan, dan profil disimpan secara lokal di perangkat pengguna melalui IndexedDB tanpa server eksternal.
