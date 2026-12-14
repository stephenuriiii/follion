# bookqu

Aplikasi catatan dan jurnal membaca pribadi berbasis PWA yang ringan dan berjalan offline.

## Fitur Utama

- Katalog buku dengan pencarian (tidak peka huruf besar/kecil dan aksen), filter status (Want to Read, Reading, Paused, Read), pengurutan, dan sampul gambar terkompresi atau placeholder inisial warna palet.
- Tambah dan ubah buku beserta info tambahan (penerbit, tahun, ISBN, sinopsis, tanggal mulai/selesai, dan rating).
- Detail buku dengan kontrol status berbasis aturan transisi, pencatatan progres mode halaman atau persen, koreksi mundur, serta penghapusan atomik.
- Catatan dan kutipan per buku dengan referensi halaman, penanda favorit, dan tombol salin kutipan.
- Jurnal membaca yang menggabungkan catatan, kutipan, dan opsi entri progres dari seluruh buku dalam satu linimasa.
- Statistik bacaan: buku selesai tahun ini dibanding target tahunan, halaman dibaca 30 hari terakhir, streak harian, jumlah per status, dan grafik batang mingguan 12 minggu.
- Pengaturan profil, target tahunan, ekspor/impor cadangan JSON (gabung atau timpa), ekspor Excel (.xlsx) berisi sheet buku, riwayat progres, dan catatan, status penyimpanan persisten, tombol pasang PWA, serta reset data.

## Teknologi

- React 19 dan TypeScript
- Vite 6 dan Tailwind CSS v4
- IndexedDB untuk penyimpanan lokal
- GSAP 3 untuk transisi splash, layar, dan modal
- Lucide React untuk ikon
- SheetJS (xlsx) yang dimuat dinamis hanya saat ekspor Excel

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
