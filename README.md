# Follion

Follion adalah aplikasi web progresif (PWA) untuk mencatat koleksi buku, progres bacaan, catatan, dan kutipan secara pribadi. Seluruh antarmuka dan penyimpanan data dirancang untuk bekerja offline langsung di peramban perangkat pengguna.

## Fitur Utama

- **Beranda**: ringkasan bacaan harian, kartu buku yang sedang dibaca dengan cincin progres dan perkiraan selesai, aksi cepat, target tahunan, streak harian, grafik minggu ini, kutipan hari ini, antrean baca, terakhir selesai, dan aktivitas terbaru.
- **Katalog & Detail Buku**: pencarian dan filter status (`Want to Read`, `Reading`, `Paused`, `Read`), pengurutan, unggah sampul terkompresi atau placeholder inisial, log progres (halaman atau persen) beserta koreksi mundur, dan riwayat per tanggal.
- **Jurnal Membaca**: catatan dan kutipan dari seluruh buku lengkap dengan nomor halaman, penanda favorit, salin kutipan, pencarian, dan filter jenis.
- **Statistik**: buku selesai tahun ini dibanding target tahunan, halaman 30 hari terakhir, streak aktif, jumlah buku per status, dan grafik batang 12 minggu.
- **Profil & Cadangan**: ubah nama, foto profil lokal, tujuan dan target tahunan, ekspor/impor JSON (gabung atau timpa), ekspor Excel (`.xlsx`), penyimpanan persisten, serta reset data.

## Teknologi

- React 19, TypeScript (strict), Vite 6, Tailwind CSS v4
- IndexedDB untuk penyimpanan data lokal dan Service Worker untuk dukungan offline
- GSAP 3 untuk animasi ringan (menghormati `prefers-reduced-motion`)
- Lucide React untuk ikon dan SheetJS (`xlsx`) yang dimuat dinamis saat ekspor Excel

## Cara Menjalankan

Prasyarat: Node.js `>=20`.

```bash
npm install
npm run dev
```

Untuk build produksi dan pratinjau lokal:

```bash
npm run build
npm run preview
```

## Data dan Privasi

Seluruh data buku, sampul, log progres, catatan, foto profil, dan pengaturan tersimpan di IndexedDB peramban pada perangkat pengguna tanpa server atau akun. Cadangkan data secara berkala melalui menu Profil dengan tombol **Ekspor JSON**, terutama pada perangkat yang dapat membersihkan penyimpanan lokal saat jarang dibuka.

## Cara Pasang (PWA)

- **Android (Chrome/Edge)**: buka halaman Follion melalui HTTPS, lalu tekan **Pasang Follion** di menu Profil atau pilih **Install app** / **Tambahkan ke layar utama** dari menu peramban.
- **iOS (Safari)**: buka halaman Follion melalui HTTPS di Safari, ketuk tombol **Bagikan**, lalu pilih **Tambah ke Layar Utama**.

## Deploy ke Vercel

1. Unggah repositori ke GitHub.
2. Di Vercel, pilih **Add New Project** dan impor repositori tersebut.
3. Gunakan preset **Vite** dengan build command `npm run build` dan output directory `dist` (konfigurasi rewrite dan header cache sudah tersedia di `vercel.json`).

## Struktur Folder

```text
assets/          Sumber ikon aplikasi (icon.png)
public/          Manifest PWA, ikon hasil generate, dan service worker (sw.js)
scripts/         Skrip pembuat ikon PWA (make-icons.mjs)
src/
  components/    Layar utama, navigasi bawah, modal formulir, dialog, dan form field
  db/            Wrapper IndexedDB dan transaksi atomik
  utils/         Logika buku, tanggal, streak, gambar, router, profil, dan PWA
```
