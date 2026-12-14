# PROGRESS - bookqu

## 1. Konteks Proyek dan Tujuan

- Folder kerja lokal: `D:\bookqu`
- Proyek ini memodernisasi proyek lama satu file HTML ("Book Tracker" / Catatan Buku) menjadi Progressive Web App (PWA) multi-file bernama **bookqu** (offline-first, satu pengguna, IndexedDB).
- **Prompt 1** (selesai): fondasi proyek (audit proyek lama, setup Vite + React 19 + TypeScript strict + Tailwind CSS v4, design system, wrapper IndexedDB, logika inti murni, ikon dan PWA shell, splash GSAP, onboarding satu pengguna, persiapan repositori GitHub, dan `PROGRESS.md`).
- **Prompt 2** (selesai): seluruh layar fitur penuh (`LibraryScreen`, `BookFormModal`, `BookDetailScreen`, `ProgressLogModal`, `NoteFormModal`, `JournalScreen`, `StatsScreen`, `ProfileScreen`), ekspor/impor JSON & Excel, penyelesaian, QA logika, dan kesiapan rilis GitHub + Vercel.

## 2. Alur Rilis

1. Pengguna melakukan `git push` repositori lokal ke GitHub secara mandiri (agen dilarang menjalankan `git push`, menambah remote, atau menyentuh kredensial/token).
2. Vercel terhubung ke repositori GitHub tersebut dan melakukan build otomatis (`npm run build`, output `dist/`) dengan konfigurasi `vercel.json`.

## 3. Ketentuan Mutlak dari Pengguna

- Dilarang memakai emoji atau emoticon dalam bentuk apa pun (UI, kode, komentar, nama file, pesan commit, dokumen).
- Dilarang memakai tanda pisah panjang (em dash) maupun en dash. Gunakan koma, titik, titik dua, atau tanda hubung biasa (`-`).
- Dilarang gradien berlebihan. Gunakan warna solid (gradien hanya boleh jika sangat halus dan benar-benar perlu, dan harus dicatat alasannya).
- Hindari desain generik berlebihan: tanpa glassmorphism, tanpa efek glow, tanpa tumpukan bayangan, tanpa sudut membulat raksasa di semua elemen, tanpa deretan kartu identik berisi ikon di lingkaran berwarna, dan tanpa salinan pemasaran generik. Gunakan hierarki tipografi yang jelas, jarak konsisten, dan teks bahasa Indonesia yang ringkas serta natural.
- Seringan mungkin untuk deploy di Vercel. Tambah dependensi baru hanya jika benar-benar perlu dan catat alasannya.
- Bahasa antarmuka: Indonesia. Label status memakai istilah asli: `Want to Read`, `Reading`, `Paused`, `Read`.
- Lingkungan Windows menggunakan perintah yang kompatibel dengan PowerShell 5.1.
- Jangan menjalankan `git push`, jangan menambahkan remote, dan jangan menyentuh kredensial/token.

## 4. Keputusan Teknis dan Alasannya

1. **Warna dan Kontras (`src/index.css`)**:
   - Palet pastel pengguna: `#C5ADED` (Reading / tema utama), `#FBABEB` (tombol aksi utama), `#FFC8DD` (Paused), `#BCE0FF` (Want to Read), `#A2D2FF` (Read).
   - Warna tinta utama `#2B2840` dan sekunder `#585370` di atas permukaan hangat terang `#FAF8F6` dan `#FFFFFF` agar selalu memenuhi kontras minimal WCAG AA. Tidak ada teks putih di atas warna pastel.
   - Status selalu menampilkan label teks melalui komponen `StatusBadge`.
   - Tidak ada gradien yang dipakai di seluruh UI (semua warna solid).
2. **Tipografi Offline dan Ringan**:
   - Memakai system font stack (`--font-sans`) tanpa CDN dan tanpa file font eksternal sehingga aplikasi 100% bisa berjalan offline sejak kunjungan pertama dan ukuran bundle CSS tetap kecil (~6.08 KB gzip).
3. **Splash Screen dan Gambar Startup iOS**:
   - Splash awal memakai CSS inline `#boot-splash` di `index.html` berlatar warna tema `#C5ADED` dengan ikon `/icons/icon-192.png` agar muncul instan sebelum JS dieksekusi.
   - Komponen `Splash` menggunakan GSAP 3 core (`gsap.to`) berdurasi 450 ms untuk memudarkan `#boot-splash` setelah database terbuka, dan langsung menghapus elemen tanpa animasi jika `prefers-reduced-motion: reduce` aktif.
   - Gambar startup khusus iOS (`apple-touch-startup-image`) sengaja dilewati untuk menjaga ukuran repositori dan build tetap ringan (tetap menyertakan `apple-touch-icon` 180x180 solid tanpa transparansi).
4. **Pembaruan Service Worker dan Prefetch Layar (`public/sw.js`, `src/utils/pwa.ts`, `src/App.tsx`)**:
   - Ditulis manual tanpa Workbox dengan strategi cache-first untuk `/assets/*`, network-first berfallback cache `/index.html` untuk navigasi, dan pembersihan cache versi lama pada event `activate`.
   - Service worker hanya didaftarkan di mode produksi (`import.meta.env.PROD`).
   - Tidak memanggil `skipWaiting()` otomatis saat `install`: jika versi baru terdeteksi (`waiting`), muncul banner "Versi baru tersedia" dengan tombol "Muat Ulang" yang memeriksa apakah fokus pengguna sedang berada di elemen input/form agar pengisian form tidak terpotong paksa.
   - Di `App.tsx`, setelah onboarding selesai di mode produksi, layar lazy (`BookDetailScreen`, `JournalScreen`, `StatsScreen`, `ProfileScreen`) di-prefetch ringan setelah jeda 1.5 detik agar service worker meng-cache seluruh chunk layar setelah kunjungan pertama tanpa membebani muat awal atau memuat `xlsx`.
5. **Komponen dan Transaksi Tambahan (Prompt 2)**:
   - Memisahkan `NoteFormModal.tsx` agar dapat dipakai ulang oleh `BookDetailScreen` dan `JournalScreen` tanpa duplikasi logika.
   - Menambahkan `saveBookWithCoverAtomic`, `getAllCovers`, `importBackupAtomic`, dan `resetAllDataAtomic` di `src/db/indexedDB.ts` agar operasi tulis sampul, recalculation log saat ubah `totalPages`, impor cadangan, dan reset total berjalan atomik.
   - Memperbarui `CoverImage.tsx` agar sampul tanpa gambar memakai warna solid deterministik dari palet berdasarkan hash judul (`getCoverPaletteColor`) dan inisial judul (`getTitleInitials`).
   - Menambahkan trap fokus keyboard (`Tab` / `Shift+Tab`) dan transisi singkat GSAP (menghormati `prefers-reduced-motion`) pada `Modal.tsx`.
   - Mengganti `ScreenPlaceholders.tsx` dengan layar fitur penuh yang dimuat lazy lewat `React.lazy`.
6. **Dependensi**:
   - Runtime: `react`, `react-dom` (React 19), `lucide-react` (impor per ikon), `gsap` (core saja), `xlsx` (hanya dimuat via dynamic `import('xlsx')` saat tombol Ekspor Excel ditekan di `ProfileScreen`).
   - Dev: `vite`, `@vitejs/plugin-react`, `typescript` (~5.8), `tailwindcss`, `@tailwindcss/vite`, `@types/react`, `@types/react-dom`, `sharp` (hanya untuk skrip manual `scripts/make-icons.mjs`, bukan bagian dari `npm run build`).
7. **Migrasi Data Lama**:
   - Menyediakan `migrateLegacyLocalStorageOnce()` di `src/db/indexedDB.ts` yang berjalan satu kali apabila origin sama masih memiliki `bookTrackerProfiles_v1` atau `bookTrackerData_v1` di `localStorage` dan store `books` di IndexedDB masih kosong.

## 5. Hasil Audit Proyek Lama

Berkas lama yang diaudit dan dipindahkan ke `legacy/`:
- `legacy/book-tracker.html` (3702 baris, 190 KB, single-file HTML/CSS/JS)
- `legacy/DESIGN.md`
- `legacy/README.md`
- `legacy/book-test-data - Test Data(2).csv`

Bug dan ketidaksesuaian logika yang ditemukan dan diperbaiki di `bookqu`:
1. **Sinkronisasi progres dan log**: di `bookqu`, `currentPage` dan `percent` selalu diturunkan dari log terbaru lewat `recomputeLogSeries` dan `deriveProgressFromLogs`. Edit/hapus log maupun perubahan `totalPages` menghitung ulang seluruh rangkaian log dalam transaksi atomik. Pencapaian 100% tidak mengubah status ke `Read` secara diam-diam, melainkan meminta konfirmasi pengguna.
2. **Penanganan tanggal**: seluruh tanggal harian memakai zona waktu lokal (`toLocalYmd`, `today()`, `parseYmd`, `diffDays` berbasis `Date.UTC`), tanpa `toISOString()` untuk tanggal harian.
3. **Penyimpanan dan penghapusan data**: sampul dikompres ke `Blob` di store `covers` terpisah dari `books`; hapus buku menghapus `books`, `covers`, `progressLogs`, dan `notes` dalam satu transaksi atomik.

## 6. Model Data (`src/types.ts` dan `src/db/indexedDB.ts`)

Database IndexedDB: `bookqu-db` (versi `1`).

1. **`books`** (keyPath: `id`, index: `status`, `updatedAt`)
2. **`covers`** (keyPath: `bookId`)
3. **`progressLogs`** (keyPath: `id`, index: `bookId`, `date`)
4. **`notes`** (keyPath: `id`, index: `bookId`, `createdAt`)
5. **`settings`** (keyPath: `key`: `profile`, `yearlyGoal`, `storagePersisted`, `legacyMigrated`)

## 7. Struktur Folder Aktual

```
bookqu/
  assets/
    icon.png
  legacy/
    book-test-data - Test Data(2).csv
    book-tracker.html
    DESIGN.md
    README.md
  public/
    icons/
      apple-touch-icon.png
      favicon-32.png
      favicon-48.png
      icon-192.png
      icon-512.png
      icon-maskable-512.png
    manifest.json
    sw.js
  scripts/
    make-icons.mjs
  src/
    components/
      BookDetailScreen.tsx
      BookFormModal.tsx
      BottomNav.tsx
      ConfirmDialog.tsx
      CoverImage.tsx
      JournalScreen.tsx
      LibraryScreen.tsx
      Modal.tsx
      NoteFormModal.tsx
      Onboarding.tsx
      ProfileScreen.tsx
      ProgressLogModal.tsx
      Splash.tsx
      StatsScreen.tsx
      StatusBadge.tsx
    db/
      indexedDB.ts
    utils/
      bookHelpers.ts
      dateHelpers.ts
      imageHelpers.ts
      pwa.ts
      router.ts
      streakLogic.ts
    App.tsx
    index.css
    main.tsx
    types.ts
    vite-env.d.ts
  .gitattributes
  .gitignore
  index.html
  package.json
  package-lock.json
  PROGRESS.md
  README.md
  tsconfig.json
  vercel.json
  vite.config.ts
```

## 8. Checklist Bertahap

### Prompt 1 (Fondasi)
- [x] Langkah 0: Audit proyek lama dan pindahkan berkas lama ke `legacy/`
- [x] Langkah 1: Setup Vite 6, React 19, TypeScript strict, Tailwind CSS v4, lucide-react, GSAP 3, xlsx, `engines` Node >=20, dan `vercel.json`
- [x] Langkah 2: Susun struktur folder proyek
- [x] Langkah 3: Buat design system di `src/index.css`
- [x] Langkah 4: Buat model data `src/types.ts` dan wrapper IndexedDB `src/db/indexedDB.ts`
- [x] Langkah 5: Buat logika inti murni di `src/utils/`
- [x] Langkah 6: Buat ikon PWA lewat `scripts/make-icons.mjs`, `manifest.json`, `sw.js`, `index.html`, dan `Splash`
- [x] Langkah 7: Buat `Onboarding`, `BottomNav`, `StatusBadge`, `CoverImage`, `ConfirmDialog`, `Modal`, dan `App.tsx`
- [x] Langkah 8: Buat `.gitignore`, `.gitattributes`, `README.md`, pemeriksaan teks/kapitalisasi, dan inisialisasi git + commit lokal
- [x] Langkah 9: Buat `PROGRESS.md` dan verifikasi build

### Prompt 2 (Layar Fitur dan Kesiapan Rilis)
- [x] Layar Buku (`#/` - `LibraryScreen.tsx`): sapaan, pencarian debounced tanpa pembeda huruf/aksen, chip filter status berjumlah, pengurutan, grid cover responsif, placeholder inisial warna palet, keadaan kosong
- [x] Form Buku (`BookFormModal.tsx`): unggah/kompres/pratinjau/hapus cover, validasi inline, info tambahan lipat, rating saat Read, transaksi atomik
- [x] Layar Detail Buku (`#/book/:id` - `BookDetailScreen.tsx`): info lengkap, kontrol 4 status sesuai `bookHelpers`, progres bar, tab Riwayat (dikelompokkan per tanggal, edit/hapus log + hitung ulang), tab Catatan (filter, favorit, salin kutipan, tambah/ubah/hapus), hapus buku atomik via `ConfirmDialog`
- [x] Modal Log Progres (`ProgressLogModal.tsx`): tanggal lokal bawaan hari ini, mode Halaman/Persen, pratinjau langsung, peringatan koreksi mundur, tawaran status Read saat 100%
- [x] Layar Jurnal (`#/journal` - `JournalScreen.tsx` + `NoteFormModal.tsx`): linimasa gabungan catatan dan kutipan, filter jenis & buku, pencarian, opsi entri progres, tambah cepat, salin kutipan
- [x] Layar Statistik (`#/stats` - `StatsScreen.tsx`): selesai tahun ini vs target, halaman 30 hari terakhir, streak harian, jumlah per status, grafik batang SVG 12 minggu dengan label angka
- [x] Layar Profil (`#/profile` - `ProfileScreen.tsx`): edit nama/tujuan/target, ekspor/impor JSON (gabung/timpa + validasi), ekspor Excel via dynamic `import('xlsx')`, status `storagePersisted` + edukasi backup iOS, tombol Install PWA / petunjuk iOS, reset data dengan konfirmasi ketik `HAPUS`, nomor versi aplikasi
- [x] Aksesibilitas dan gerak: trap fokus di `Modal`, tutup dengan Escape, atribut ARIA, label input, target sentuh >=44px, GSAP singkat dengan `prefers-reduced-motion`
- [x] QA logika dan build: verifikasi skenario logika inti + router + Excel 3 sheet lewat skrip Node, `npx tsc --noEmit`, `npm run build`, pemindaian bebas emoji/em-dash/en-dash/path absolut, dan pembaruan `README.md` + `PROGRESS.md`

## 9. Log Pekerjaan

- **2026-12-14 (Prompt 1)**:
  - Audit proyek lama dan pindahkan ke `legacy/`, setup Vite + React 19 + TS strict + Tailwind v4, buat design system, IndexedDB wrapper, logika inti, ikon PWA, splash GSAP, onboarding, uji pratinjau browser dasar, serta commit awal (`662df5e`).
- **2026-12-14 (Prompt 2)**:
  - Memperluas `src/db/indexedDB.ts` (`saveBookWithCoverAtomic`, `getAllCovers`, `importBackupAtomic`, `resetAllDataAtomic`), `src/utils/bookHelpers.ts` (`createId`, `normalizeSearchText`, `matchesBookQuery`, `getCoverPaletteColor`, `getTitleInitials`), `CoverImage.tsx` (placeholder warna palet berbasis hash judul), dan `Modal.tsx` (trap fokus keyboard + GSAP).
  - Mengimplementasikan `BookFormModal.tsx`, `ProgressLogModal.tsx`, `LibraryScreen.tsx`, `NoteFormModal.tsx`, `BookDetailScreen.tsx`, `JournalScreen.tsx`, `StatsScreen.tsx`, dan `ProfileScreen.tsx`, lalu menghubungkannya secara lazy di `src/App.tsx` (menghapus `ScreenPlaceholders.tsx`).
  - Memperbarui `README.md` agar daftar fitur sesuai implementasi akhir.
  - Menjalankan skrip QA Node (lulus untuk tanggal lokal sebelum 07.00 WIB, pencarian aksen/case, buku tanpa total halaman, ubah total halaman setelah log, koreksi mundur, dua log di tanggal sama, hapus log terbaru, konfirmasi 100% ke Read, log pada status Paused, streak, hash router, dan pembuatan file Excel 3 sheet via `xlsx`).
  - Menjalankan `npx tsc --noEmit` dan `npm run build` tanpa error (bundle utama ~108.8 KB gzip, chunk `xlsx` terpisah ~143.1 KB gzip).
  - Menjalankan pemindaian karakter terlarang (bebas emoji, em dash, en dash, dan path absolut Windows di luar `PROGRESS.md`).

## 10. Masalah yang Diketahui / Catatan Pengujian

- Uji otomatis end-to-end UI via subagent `browser` (`flash`) pada tahap Prompt 2 gagal dijalankan karena kuota model pada subagent mencapai batas (HTTP 429 `RESOURCE_EXHAUSTED`), dan pada verifikasi Prompt 1 subagent `webview_browser` tidak mendukung kontrol jaringan offline CDP maupun `page.evaluate`. Oleh karena itu, seluruh alur logika inti dan build produksi sudah teruji otomatis, sedangkan pengujian interaktif penuh di browser (termasuk uji klik seluruh layar, ekspor/impor file nyata, dan reload offline di DevTools -> Application -> Service Workers) disarankan dilakukan manual satu kali sebelum/sesudah deploy.

## 11. Ide Pengembangan Berikutnya

- Menambahkan impor berkas JSON dari proyek lama (`bookTrackerProfiles_v1`) bagi pengguna yang sebelumnya membuka `book-tracker.html` lewat `file://`.
- Menambahkan dukungan cari/ambil metadata buku opsional lewat ISBN saat perangkat online.
- Menambahkan mode gelap otomatis atau pilihan tema kontras tinggi di layar Profil.

## 12. Langkah Rilis ke GitHub dan Vercel

1. Buat repositori kosong di GitHub (tanpa README, tanpa `.gitignore` bawaan GitHub agar tidak konflik).
2. Di `D:\bookqu` jalankan: `git remote add origin URL_REPO`, `git branch -M main`, `git push -u origin main`.
3. Di Vercel pilih Add New Project, impor repositori itu, framework preset Vite, build command `npm run build`, output directory `dist`, lalu Deploy.
4. Setelah live, buka lewat HTTPS di smartphone dan uji instalasi PWA (Android lewat tombol Install, iOS lewat Bagikan lalu Tambah ke Layar Utama).
5. Untuk pembaruan berikutnya: `git add`, `git commit`, `git push`, dan Vercel akan men-deploy otomatis.
