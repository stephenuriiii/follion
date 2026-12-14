# bookqu

Aplikasi katalog dan jurnal membaca pribadi berbasis PWA yang ringan dan berjalan offline.

## Fitur Utama

- **Beranda (Dashboard)**: ringkasan personal sesuai waktu lokal, kartu buku yang sedang dibaca dengan cincin progres dan perkiraan selesai, aksi cepat tambah buku dan tulis catatan, target tahunan, streak harian, grafik membaca minggu ini, kutipan hari ini, antrean baca, buku terakhir selesai, dan aktivitas terbaru.
- **Katalog Buku**: pencarian (tidak peka huruf besar/kecil dan aksen), filter status (`Want to Read`, `Reading`, `Paused`, `Read`), pengurutan, dan sampul gambar terkompresi atau placeholder inisial warna palet.
- **Tambah & Ubah Buku**: info tambahan lipat (penerbit, tahun, ISBN), sinopsis, tanggal mulai/selesai, dan rating.
- **Detail Buku**: kontrol status berbasis aturan transisi, pencatatan progres mode halaman atau persen, koreksi mundur, tab riwayat progres dan catatan, serta penghapusan atomik.
- **Catatan & Kutipan**: referensi halaman, penanda favorit, salin kutipan, serta layar Jurnal Membaca untuk seluruh buku.
- **Statistik**: buku selesai tahun ini dibanding target tahunan, halaman dibaca 30 hari terakhir, streak harian, jumlah per status, dan grafik batang mingguan 12 minggu.
- **Profil & Cadangan**: foto profil lokal (otomatis dipotong persegi dan dikompres dengan orientasi EXIF), edit nama/tujuan/target tahunan, ekspor/impor cadangan JSON (gabung atau timpa), ekspor Excel (`.xlsx`) berisi 3 sheet, status penyimpanan persisten, pasang PWA, dan reset data.

## Teknologi

- React 19 dan TypeScript
- Vite 6 dan Tailwind CSS v4
- IndexedDB untuk penyimpanan lokal
- GSAP 3 untuk transisi dan animasi dashboard (menghormati `prefers-reduced-motion`)
- Lucide React untuk ikon
- SheetJS (`xlsx`) yang dimuat dinamis hanya saat ekspor Excel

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

Seluruh data buku, sampul, log progres, catatan, foto profil, dan pengaturan disimpan secara lokal di perangkat pengguna melalui IndexedDB tanpa server eksternal.
