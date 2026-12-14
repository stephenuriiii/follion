# PROGRESS - Follion

## 1. Konteks Proyek dan Tujuan

- Proyek ini memodernisasi proyek lama satu file HTML ("Book Tracker" / Catatan Buku) menjadi Progressive Web App (PWA) multi-file (offline-first, satu pengguna, IndexedDB) bernama **Follion** (nama awal: **bookqu**).
- **Prompt 1** (selesai): fondasi proyek (audit proyek lama, setup Vite + React 19 + TypeScript strict + Tailwind CSS v4, design system, wrapper IndexedDB, logika inti murni, ikon dan PWA shell, splash GSAP, onboarding satu pengguna, persiapan repositori GitHub, dan `PROGRESS.md`).
- **Prompt 2** (selesai): seluruh layar fitur penuh (`LibraryScreen`, `BookFormModal`, `BookDetailScreen`, `ProgressLogModal`, `NoteFormModal`, `JournalScreen`, `StatsScreen`, `ProfileScreen`), ekspor/impor JSON & Excel, penyelesaian, QA logika, dan kesiapan rilis GitHub + Vercel.
- **Prompt 3 / Revisi UI** (selesai, versi `1.1.0`): palet baru total (`ink`, `terracotta`, `beige`, `cream`), skala jarak 4 px dan komponen form bersama (`Field`, `SearchInput`, `SelectField`, `DateField`) dengan kontrak CSS Chevron Down, onboarding dengan contoh nama "Diana", foto profil pengguna (`Avatar`, `AvatarPicker`, `compressAvatar`), Dashboard baru sebagai layar utama (`#/`), serta sinkronisasi PWA & precache otomatis.
- **Revisi 4 - Follion** (selesai, versi `1.2.0`): penggantian identitas aplikasi menjadi Follion (sambil menjaga database `bookqu-db` dan kompatibilitas impor cadangan lama), pembaruan ikon tanpa pembungkus, token ukuran ringkas dengan floating bottom tab bar tunggal di semua lebar layar, perapihan seluruh layar dan modal, audit kontras berbasis Chrome headless CDP, serta pembaruan `README.md`.

## 2. Alur Rilis

1. Pengguna melakukan `git push` repositori lokal ke GitHub secara mandiri (agen dilarang menjalankan `git push`, menambah remote, atau menyentuh kredensial/token).
2. Vercel terhubung ke repositori GitHub tersebut dan melakukan build otomatis (`npm run build`, output `dist/`) dengan konfigurasi `vercel.json`.

## 3. Ketentuan Mutlak dari Pengguna

- Dilarang memakai emoji atau emoticon dalam bentuk apa pun (UI, kode, komentar, nama file, pesan commit, dokumen).
- Dilarang memakai tanda pisah panjang (em dash) maupun en dash. Gunakan koma, titik, titik dua, atau tanda hubung biasa (`-`).
- Warna solid, tanpa gradien di seluruh UI maupun CSS.
- Hindari desain generik berlebihan: tanpa glassmorphism, tanpa efek glow, tanpa tumpukan bayangan, tanpa sudut membulat raksasa di semua elemen, tanpa deretan kartu identik berisi ikon di lingkaran berwarna, dan tanpa salinan pemasaran generik. Gunakan hierarki tipografi yang jelas, jarak konsisten, dan teks bahasa Indonesia yang ringkas serta natural.
- Seringan mungkin untuk deploy di Vercel. Tambah dependensi baru hanya jika benar-benar perlu dan catat alasannya.
- Bahasa antarmuka: Indonesia. Label status memakai istilah asli: `Want to Read`, `Reading`, `Paused`, `Read`.
- Lingkungan Windows menggunakan perintah yang kompatibel dengan PowerShell 5.1.
- Jangan menjalankan `git push`, jangan menambahkan remote, dan jangan menyentuh kredensial/token.

## 4. Keputusan Teknis dan Alasannya

1. **Palet Warna dan Kontras (`src/index.css`)**:
   - Seluruh palet pastel lama diganti total lewat `@theme` Tailwind v4 dengan 4 warna inti:
     - `ink`: `#1F1A1A`
     - `terracotta`: `#C86D51`
     - `beige`: `#E5D3C5` (varian ditekan `--beige-pressed`: `#D6C1B0`)
     - `cream`: `#FAF6F2` (latar halaman dan kartu)
   - Turunan hanya memakai opasitas dari `ink` (`70%`, `65%`, `50%`, `15%`, `8%`) dan `cream` (`75%`, `20%`).
   - Aturan kontras: teks utama `ink`, teks sekunder `ink` 70%, placeholder `ink` 65%; tombol utama latar `ink` teks `cream`, tombol sekunder latar `beige` teks `ink`, tombol destruktif/terracotta memakai teks `ink`; `terracotta` di atas `cream` hanya untuk grafis, garis, penanda, dan angka `>= 24 px`; focus-visible `outline 2px` `ink` offset `2px` (`cream` di atas permukaan `ink`).
   - Status selalu menampilkan label teks lewat `StatusBadge`: `Want to Read` (`beige`/`ink`), `Reading` (`terracotta`/`ink`), `Paused` (outline `ink` 1 px / `ink`), `Read` (`ink`/`cream`).
2. **Tipografi Offline dan Ringan**:
   - Memakai serif sistem (`--font-serif`: `Georgia, "Times New Roman", Times, serif`) untuk judul besar dan kutipan, serta sans sistem (`--font-sans`) dengan `tabular-nums` untuk isi dan angka tanpa CDN maupun file font eksternal.
3. **Splash Screen dan Sinkronisasi PWA (`index.html`, `public/manifest.json`, `public/sw.js`, `vite.config.ts`)**:
   - Berdasarkan kontras visual ikon (`assets/icon.png` berbentuk foto lingkaran bernuansa gelap dengan sudut transparan), latar splash, `manifest.json` (`theme_color` dan `background_color`), `icon-maskable-512.png`, dan `apple-touch-icon.png` memakai `#FAF6F2` (`cream`) dengan teks `#1F1A1A` (`ink`).
   - Komponen `Splash` memudarkan `#boot-splash` setelah database terbuka dan chunk `DashboardScreen` siap (durasi 450 ms, atau langsung dihapus jika `prefers-reduced-motion: reduce` aktif).
   - `public/sw.js` memakai `CACHE_NAME = 'bookqu-v2'` dengan plugin Vite kecil buatan sendiri (`injectSwPrecachePlugin` di `vite.config.ts`) untuk menyuntikkan daftar seluruh chunk `.js`/`.css` hasil build (kecuali `xlsx-*`) ke `BUILD_ASSETS` pada `dist/sw.js`, sehingga seluruh layar bekerja offline setelah kunjungan pertama tanpa Workbox.
   - Tidak memanggil `skipWaiting()` otomatis saat `install`: jika versi baru terdeteksi, banner "Versi baru tersedia" muncul dan memeriksa `isUserEditingForm()` sebelum memuat ulang.
4. **Foto Profil Pengguna (`imageHelpers.ts`, `profileStore.ts`, `Avatar.tsx`, `AvatarPicker.tsx`)**:
   - Disimpan di store `settings` dengan kunci `'avatar'` (`{ blob, updatedAt }`) tanpa mengubah versi skema IndexedDB (`DB_VERSION = 1`).
   - `compressAvatar(file)` memvalidasi tipe gambar dan batas 10 MB, membaca orientasi EXIF lewat `createImageBitmap(..., { imageOrientation: 'from-image' })`, memotong persegi dari tengah `256 x 256 px` di atas latar `#E5D3C5` (`beige`), dan mengompres ke WebP/JPEG kualitas `0.85`.
   - `profileStore.ts` menggunakan `useSyncExternalStore` (tanpa library tambahan) dan mencabut Object URL lama secara aman saat foto diperbarui atau dihapus.
5. **Dashboard dan Agregasi Data (`DashboardScreen.tsx`, `indexedDB.ts`, `bookHelpers.ts`, `dateHelpers.ts`, `streakLogic.ts`)**:
   - `getDashboardData()` membaca `books`, `progressLogs`, `notes`, dan `yearlyGoal` dalam satu transaksi `readonly` tanpa kueri per buku.
   - Seluruh kalkulasi (`computeYearlyGoalSummary`, `estimateBookFinish`, `computeWeeklyReadingBars`, `pickQuoteOfTheDay`, `buildRecentActivity`, `buildDashboardContextLine`, `getGreetingByHour`, `getStreakStatusLabel`) berada di fungsi murni.
   - Animasi GSAP 3 core di Dashboard dibersihkan lewat `gsap.context`, dinonaktifkan penuh saat `prefers-reduced-motion: reduce`, memainkan intro hanya sekali per sesi, dan menganimasikan perubahan nilai dari lama ke baru tanpa kedipan setelah `Catat progres`.
6. **Dependensi**:
   - Runtime: `react`, `react-dom` (React 19), `lucide-react` (impor per ikon), `gsap` (core saja), `xlsx` (hanya dimuat via dynamic `import('xlsx')` saat tombol Ekspor Excel ditekan di `ProfileScreen`).
   - Dev: `vite`, `@vitejs/plugin-react`, `typescript` (~5.8), `tailwindcss`, `@tailwindcss/vite`, `@types/react`, `@types/react-dom`, `sharp` (hanya untuk skrip manual `scripts/make-icons.mjs`, bukan bagian dari `npm run build`).
7. **Migrasi Data Lama**:
   - Menyediakan `migrateLegacyLocalStorageOnce()` di `src/db/indexedDB.ts` yang berjalan satu kali apabila origin sama masih memiliki `bookTrackerProfiles_v1` atau `bookTrackerData_v1` di `localStorage` dan store `books` di IndexedDB masih kosong.
8. **Revisi 4 - Follion (`src/index.css`, `BottomNav.tsx`, `scripts/make-icons.mjs`, `Modal.tsx`)**:
   - Identitas aplikasi diubah ke **Follion** (`package.json`, `manifest.json`, `index.html`, `sw.js` `CACHE_NAME = 'follion-v1'`), sedangkan `DB_NAME = 'bookqu-db'`, store, kunci `settings`/`localStorage` lama, serta dukungan impor JSON `bookqu` tetap dipertahankan.
   - Ikon PWA transparan hanya di-resize tanpa pembungkus, sedangkan `apple-touch-icon.png` dan `icon-maskable-512.png` diisi penuh 100% berlatar sudut solid gelap `rgb(93, 91, 93)` dari sampel tepi `assets/icon.png`.
   - Tata letak memakai lebar konten maksimum `720px` di tengah dengan satu floating bottom tab bar (`min(calc(100% - 32px), 360px)`, tinggi `52px`) di semua lebar layar; tombol/chip ringkas mempertahankan area sentuh `44px` via `::after`.
   - Keterbacaan teks dikunci dengan `color-scheme: light` (`:root` dan meta `color-scheme`), aturan `:disabled`/`:-webkit-autofill`/`::placeholder` (`--ink-70`), serta root `1rem = 16px` (`body` tetap `14px`) agar seluruh utilitas Tailwind sesuai skala target.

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
5. **`settings`** (keyPath: `key`: `profile`, `avatar`, `yearlyGoal`, `storagePersisted`, `legacyMigrated`)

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
      Avatar.tsx
      AvatarPicker.tsx
      BookDetailScreen.tsx
      BookFormModal.tsx
      BottomNav.tsx
      ConfirmDialog.tsx
      CoverImage.tsx
      DashboardScreen.tsx
      FormFields.tsx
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
      profileStore.ts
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
- [x] Layar Buku (`#/books` - `LibraryScreen.tsx`): pencarian debounced tanpa pembeda huruf/aksen, chip filter status berjumlah, pengurutan, grid cover responsif, placeholder inisial warna palet, keadaan kosong
- [x] Form Buku (`BookFormModal.tsx`): unggah/kompres/pratinjau/hapus cover, validasi inline, info tambahan lipat, rating saat Read, transaksi atomik
- [x] Layar Detail Buku (`#/book/:id` - `BookDetailScreen.tsx`): info lengkap, kontrol 4 status sesuai `bookHelpers`, progres bar, tab Riwayat (dikelompokkan per tanggal, edit/hapus log + hitung ulang), tab Catatan (filter, favorit, salin kutipan, tambah/ubah/hapus), hapus buku atomik via `ConfirmDialog`
- [x] Modal Log Progres (`ProgressLogModal.tsx`): tanggal lokal bawaan hari ini, mode Halaman/Persen, pratinjau langsung, peringatan koreksi mundur, tawaran status Read saat 100%
- [x] Layar Jurnal (`#/journal` - `JournalScreen.tsx` + `NoteFormModal.tsx`): linimasa gabungan catatan dan kutipan, filter jenis & buku, pencarian, opsi entri progres, tambah cepat, salin kutipan
- [x] Layar Statistik (`#/stats` - `StatsScreen.tsx`): selesai tahun ini vs target, halaman 30 hari terakhir, streak harian, jumlah per status, grafik batang SVG 12 minggu dengan label angka
- [x] Layar Profil (`#/profile` - `ProfileScreen.tsx`): edit nama/tujuan/target, ekspor/impor JSON (gabung/timpa + validasi), ekspor Excel via dynamic `import('xlsx')`, status `storagePersisted` + edukasi backup iOS, tombol Install PWA / petunjuk iOS, reset data dengan konfirmasi ketik `HAPUS`, nomor versi aplikasi
- [x] Aksesibilitas dan gerak: trap fokus di `Modal`, tutup dengan Escape, atribut ARIA, label input, target sentuh >=44px, GSAP singkat dengan `prefers-reduced-motion`
- [x] QA logika dan build: verifikasi skenario logika inti + router + Excel 3 sheet lewat skrip Node, `npx tsc --noEmit`, `npm run build`, pemindaian bebas emoji/em-dash/en-dash/path absolut, dan pembaruan `README.md` + `PROGRESS.md`

### Revisi UI (Prompt 3)
- [x] R0: Inventarisasi kode nyata sebelum revisi UI
- [x] R1: Palet baru di `src/index.css` (`@theme` Tailwind v4) dan penghapusan warna/token lama
- [x] R2: Skala jarak, proporsi, komponen form bersama (`Field`, `SearchInput`, `SelectField`, `DateField`), kontrak CSS Chevron Down, dan audit seluruh layar
- [x] R3: Onboarding dirapikan dengan contoh nama "Diana", ritme vertikal baru, dan fade masuk Dashboard
- [x] R4: Foto profil pengguna (`compressAvatar` EXIF-aware, store `settings` kunci `avatar`, hook `useProfile`, `Avatar`, `AvatarPicker`, ekspor/impor JSON)
- [x] R5: Dashboard layar utama (`#/`) dengan hero "Sedang dibaca", aksi cepat, ringkasan target & streak, grafik minggu ini, kutipan hari ini, antrean baca, terakhir selesai, aktivitas terbaru, animasi GSAP, dan rute baru (`#/books`)
- [x] R6: Sinkronisasi PWA (`manifest.json`, `index.html`, `scripts/make-icons.mjs`, `public/sw.js` cache bump & precache aset build, kenaikan versi minor `1.1.0`)
- [x] R7: Audit akhir visual (360, 390, 768, 1280 px), uji skenario, uji offline, pemindaian teks, dan pemeriksaan ukuran bundle
- [x] R8: Pembaruan `PROGRESS.md`, `README.md`, dan commit lokal

#### Ringkasan Spesifikasi Revisi UI
1. **Token Palet Baru (`src/index.css`)**:
   - `@theme`: `--color-ink: #1F1A1A`, `--color-terracotta: #C86D51`, `--color-beige: #E5D3C5`, `--color-beige-pressed: #D6C1B0`, `--color-cream: #FAF6F2`.
   - Placeholder cover tanpa gambar (`bookHelpers.ts`): 3 varian solid berdasarkan hash judul (`beige`/`ink`, `terracotta`/`ink`, `ink`/`cream`).
2. **Skala Jarak dan Angka Minimum**:
   - Kelipatan 4 px (`4, 8, 12, 16, 20, 24, 32, 40, 48, 64`), padding halaman `20 px` (mobile), `32 px` (`>=768 px`), `40 px` (`>=1280 px`).
   - Jarak antar bagian berjudul `32 px` (`40 px` di layar lebar `lg`), judul ke isi `12-16 px`, antar field `20 px`, label ke kontrol `8 px`, form ke tombol aksi `32 px`, tinggi kontrol minimum `48 px` dengan padding horizontal `16 px`, tinggi chip `38 px` (area sentuh `>=44 px`), navigasi bawah `64 px + safe-area`, padding bawah layar `nav + 24 px`.
   - Ikon seragam: `16 px` sebaris teks kecil, `18 px` di dalam field, `20 px` pada tombol aksi, `24 px` pada navigasi mobile.
3. **Kontrak CSS Chevron Down & Pencarian (`src/index.css`, `src/components/FormFields.tsx`)**:
   - `--field-x: 16px`, `--icon-md: 18px`.
   - `.field select` dan `.field input[type="date"]`: `appearance: none`, `min-height: 48px`, `padding: 0 46px 0 16px`, `text-overflow: ellipsis`, `.field-chevron` di `right: 16px` dengan `pointer-events: none`, indikator bawaan tanggal disembunyikan menutupi seluruh area (`inset: 0; opacity: 0`) plus `showPicker()`.
   - `.field-search-input`: `padding-left: 46px`, `.has-clear` `padding-right: 46px`, tombol hapus `40x40 px` di `right: 4px`.
4. **Daftar Rute Baru (`src/utils/router.ts`) dan Navigasi (`src/components/BottomNav.tsx`)**:
   - `#/` -> `DashboardScreen` (Beranda)
   - `#/books` (mendukung `?status=want|reading|paused|read`) -> `LibraryScreen` (Buku)
   - `#/book/:id` (mendukung `?tab=notes`) -> `BookDetailScreen` (tab Buku aktif, tombol Kembali memakai `history.back` bila ada riwayat in-app)
   - `#/journal` -> `JournalScreen` (Jurnal)
   - `#/stats` -> `StatsScreen` (Statistik)
   - `#/profile` -> `ProfileScreen` (Profil)
5. **Temuan Audit R2 dan Perbaikannya**:
   - Menyamakan jarak bagian layar lebar (`lg:space-y-10` = 40 px) pada seluruh 6 layar, dan jarak grid antarkartu (`gap-3 sm:gap-4 lg:gap-5`).
   - Memperbaiki kelas ganda `mt-2 pt-1 mt-auto` di `LibraryScreen.tsx` menjadi `mt-auto pt-2` agar jarak penulis ke badge selalu minimal `8 px`.
   - Menyamakan `btn-outline` menjadi `padding: 0 20px`, `gap-3` (12 px) antartombol aksi di `BookDetailScreen.tsx`, ukuran ikon aksi menjadi `20 px` (`strokeWidth={2}`), dan `white-space: nowrap; overflow: hidden; text-overflow: ellipsis` pada `input.field-input` dan `.field-search-input`.
   - Mengkalibrasi posisi slide carousel hero di `DashboardScreen.tsx` untuk memperhitungkan `gap-4` (`clientWidth + 16`) dan `p-4 sm:p-5` pada ubin ringkasan agar muat nyaman pada lebar `360 px`.

#### Inventaris R0 (Kondisi Awal Sebelum Revisi)
1. **Pemakaian warna lama**: seluruh token pastel ungu/merah-muda/biru muda dan abu-tinta lama pada `src/index.css`, backdrop `Modal.tsx`, `COVER_PALETTE` di `bookHelpers.ts`, `index.html`, `public/manifest.json`, dan `scripts/make-icons.mjs` sudah diinventarisasi dan diganti di langkah R1 dan R6.
2. **Elemen `<select>` dan `<input type="date">`**: 5 elemen `<select>` (`LibraryScreen`, `BookFormModal`, `NoteFormModal`, `JournalScreen`, `ProfileScreen`) dan 3 elemen `<input type="date">` (`BookFormModal`, `ProgressLogModal`) dipindahkan ke komponen bersama `SelectField` dan `DateField`.
3. **Ikon Chevron**: akordeon "Info tambahan" di `BookFormModal.tsx` diselaraskan menggunakan `flex justify-between gap-3 px-4`.
4. **Komponen pencarian**: `LibraryScreen` dan `JournalScreen` disatukan memakai `SearchInput`.
5. **Onboarding, avatar, rute, dan navigasi**: diperbarui penuh pada langkah R3, R4, dan R5.

## 9. Log Pekerjaan

- **2026-12-14 (Prompt 1)**:
  - Audit proyek lama dan pindahkan ke `legacy/`, setup Vite + React 19 + TS strict + Tailwind v4, buat design system, IndexedDB wrapper, logika inti, ikon PWA, splash GSAP, onboarding, uji pratinjau browser dasar, serta commit awal (`662df5e`).
- **2026-12-14 (Prompt 2)**:
  - Implementasi penuh seluruh layar fitur, transaksi atomik IndexedDB, ekspor JSON/Excel, QA logika Node, pemindaian teks, build produksi (`~108.8 KB` gzip main JS), dan commit (`0b09cdd`).
- **2026-12-14 (Prompt 3 - Revisi UI)**:
  - Mengganti palet total di `src/index.css` (`ink`, `terracotta`, `beige`, `cream`), memperbarui `StatusBadge.tsx` dan `CoverImage.tsx`.
  - Membangun `FormFields.tsx` (`Field`, `SearchInput`, `SelectField`, `DateField`), menerapkan kontrak CSS Chevron Down dan skala jarak 4 px di seluruh layar & modal.
  - Merapikan `Onboarding.tsx` (placeholder `"Contoh: Diana"`, foto profil opsional, ritme vertikal baru, transisi fade 200 ms ke Dashboard).
  - Menambahkan foto profil pengguna (`compressAvatar`, `profileStore.ts`, `Avatar.tsx`, `AvatarPicker.tsx`, store `settings` kunci `avatar`, ekspor/impor & reset di `ProfileScreen.tsx`).
  - Membangun `DashboardScreen.tsx` sebagai layar utama (`#/`), memindahkan katalog ke `#/books`, memperbarui `BottomNav.tsx` (5 tab + rail desktop dengan avatar), menambahkan `getDashboardData()` serta fungsi murni pendukung, dan animasi GSAP (menghormati `prefers-reduced-motion`).
  - Menyinkronkan PWA (`manifest.json`, `index.html`, `scripts/make-icons.mjs` dengan `#FAF6F2`, `public/sw.js` cache `bookqu-v2` + `injectSwPrecachePlugin` di `vite.config.ts`, versi `1.1.0`).
  - Menjalankan verifikasi menyeluruh: `npx tsc --noEmit` & `npm run build` (main JS `115.74 kB` gzip, `DashboardScreen` `5.94 kB` gzip, CSS `7.33 kB` gzip, `xlsx` terpisah `143.08 kB` gzip), skrip QA logika murni Node, serta dua rangkaian uji browser headless Chrome CDP (lebar `360`, `390`, `768`, `1280 px`, pengukuran posisi Chevron, onboarding, seluruh kondisi dashboard, catat progres dari dashboard, `prefers-reduced-motion`, upload PNG transparan & EXIF portrait & penolakan >10 MB, ekspor/impor/reset avatar, tombol kembali dari detail buku, dan uji offline service worker di seluruh rute).

- **2026-12-14 (Revisi 4 - Follion, v1.2.0)**:
  - Mengganti identitas aplikasi ke Follion (`index.html`, `manifest.json`, `package.json`, `sw.js` `follion-v1`, UI, ekspor JSON/Excel) tanpa mengubah `bookqu-db` maupun kompatibilitas cadangan `bookqu`.
  - Memperbarui `scripts/make-icons.mjs` (resize transparan murni dan latar sudut solid gelap `rgb(93, 91, 93)` untuk ikon maskable/Apple) serta menampilkan ikon apa adanya di splash dan onboarding.
  - Menyusun ulang token ukuran ringkas di `src/index.css` dan `FormFields.tsx`, mengganti navigasi menjadi floating bottom tab bar tunggal di semua lebar layar (`BottomNav.tsx`), serta meringkas seluruh layar (`DashboardScreen`, `LibraryScreen`, `BookDetailScreen`, `JournalScreen`, `StatsScreen`, `ProfileScreen`, `Onboarding`) dan seluruh modal/dialog/banner (`Modal.tsx` sticky actions, `max-w-[420px]`, padding `16px`).
  - Menambahkan `<meta name="color-scheme" content="light" />`, aturan `:disabled`, `:-webkit-autofill`, dan `::placeholder` (`--ink-70`), lalu memverifikasi kontras (0 pelanggaran di 23 titik uji rute & modal via canvas CDP) dan tata letak (0 issue pada 360, 390, 768, 1280 px di 6 rute, serta mode offline Service Worker).
  - Menulis ulang `README.md`, menaikkan versi ke `1.2.0`, dan memastikan hasil build produksi lolos bersih (`main` JS `115.45 kB` gzip, CSS `7.64 kB` gzip).

## 10. Masalah yang Diketahui / Catatan Pengujian

- Seluruh uji logika inti, pengukuran tata letak 4 lebar, skenario antarmuka, dan simulasi jaringan offline Service Worker telah lulus lewat skrip otomatis Node dan Chrome headless (CDP) terhadap `vite preview`.
- Uji instalasi PWA nyata di perangkat iOS Safari (Bagikan -> Tambah ke Layar Utama) dan kamera fisik ponsel Android tetap disarankan diverifikasi manual setelah deploy HTTPS di Vercel.

## 11. Ide Pengembangan Berikutnya

- Menambahkan impor berkas JSON dari proyek lama (`bookTrackerProfiles_v1`) bagi pengguna yang sebelumnya membuka `book-tracker.html` lewat `file://`.
- Menambahkan dukungan cari/ambil metadata buku opsional lewat ISBN saat perangkat online.
- Menambahkan mode gelap otomatis atau pilihan tema kontras tinggi di layar Profil.

## 12. Langkah Rilis ke GitHub dan Vercel

1. Buat repositori kosong di GitHub (tanpa README, tanpa `.gitignore` bawaan GitHub agar tidak konflik).
2. Di folder proyek lokal jalankan: `git remote add origin URL_REPO`, `git branch -M main`, `git push -u origin main` (atau cukup `git push` jika remote sudah terpasang).
3. Di Vercel pilih Add New Project, impor repositori itu, framework preset Vite, build command `npm run build`, output directory `dist`, lalu Deploy.
4. Setelah live, buka lewat HTTPS di smartphone dan uji instalasi PWA (Android lewat tombol Install, iOS lewat Bagikan lalu Tambah ke Layar Utama).
5. Untuk pembaruan berikutnya: `git add`, `git commit`, `git push`, dan Vercel akan men-deploy otomatis.

## Revisi 4 - Follion

Sedang dikerjakan: Selesai

- [x] F1 Ganti nama ke Follion
  - Mengganti nama aplikasi menjadi Follion di `index.html`, `manifest.json`, `package.json`, `package-lock.json`, `sw.js` (`follion-v1`), `Onboarding.tsx`, `BottomNav.tsx`, `ProfileScreen.tsx` (ekspor `follion-backup-*.json` dan `follion-data-*.xlsx`, sambil tetap menerima cadangan lama `bookqu`), dan `indexedDB.ts` tanpa mengubah `bookqu-db` maupun store.
- [x] F2 Ikon aplikasi
  - Memeriksa alpha `assets/icon.png` (bersih tanpa tepi terang; batas piksel buram rata-rata `rgb(93, 91, 93)`), memperbarui `scripts/make-icons.mjs` agar ikon transparan hanya di-resize dan `apple-touch-icon.png` serta `icon-maskable-512.png` penuh 100% berlatar sudut solid gelap `rgb(93, 91, 93)`, serta menghapus `border-radius` di splash `index.html`.
- [x] F3 Token ukuran ringkas
  - Menata ulang token dan kelas terpusat di `src/index.css` (`@layer base` / `@layer components`, `--content-max: 720px`, padding halaman `14/20/24px`, kontrol `40px`/`44px` sentuh, font kontrol `14px`/`16px` sentuh, tombol `40px`/`34px`, chip `30px` dengan area sentuh `44px` via `::after`, kotak `12px`/`10px`, `.page-title` `22px`, `.section-title` `16px`, `.stat-number` `24px`, dan `color-scheme: light`) serta menyelaraskan `FormFields.tsx` (chevron `16px` di `right: 12px`, `padding` `12px`/`36px`, jarak label `4px`).
- [x] F4 Bottom tab bar
  - Mengganti `BottomNav.tsx` dengan bottom tab bar melayang tunggal di semua lebar layar (`min(calc(100% - 32px), 360px)`, tinggi `52px`, radius `18px`, latar `ink`, tab aktif bidang `terracotta` radius `12px` teks `ink`, tidak aktif `cream` 75%, ikon `18px`, label `11px`, `aria-current="page"`, transisi `150ms`) serta menghapus rail samping desktop di `src/index.css` dan mengatur padding bawah konten `80px + safe-area`.
- [x] F5a Ringkas: Dashboard
  - Meringkas `DashboardScreen.tsx` dengan sampul hero `68px`, hitungan geser carousel `clientWidth + 12`, grafik mingguan tinggi `96px`, ubin ringkasan padat (`.stat-number` `24px`), tipografi/jarak token F3, serta diperiksa lewat screenshot 360px dan 1280px.
- [x] F5b Ringkas: Buku
  - Meringkas `LibraryScreen.tsx`, `StatusBadge.tsx`, dan `CoverImage.tsx` dengan grid `3/4/5` kolom (`360/600/900px`), kartu sampul tanpa kotak ganda, chip `30px`, kontrol token F3, serta diperiksa lewat screenshot 360px dan 1280px.
- [x] F5c Ringkas: Detail Buku
  - Meringkas `BookDetailScreen.tsx` menggunakan token `.page-stack`, `.page-title`, `.surface-card`, tombol kecil `.btn-sm` (`34px` dengan area sentuh `44px`), dan tata letak riwayat/catatan padat; diperiksa lewat screenshot 360px dan 1280px.
- [x] F5d Ringkas: Jurnal
  - Meringkas `JournalScreen.tsx` dengan menghapus kotak pembungkus filter (diganti garis tipis), merapikan jarak `.page-stack`, `.surface-card`, tombol `.btn-sm`, dan chip `30px`; diperiksa lewat screenshot 360px dan 1280px.
- [x] F5e Ringkas: Statistik
  - Meringkas `StatsScreen.tsx` dengan grafik 12 minggu setinggi `140px` (`width={624} height={140}`) agar teks SVG `11px` tetap seragam di layar lebar, menghapus kotak pembungkus kartu status, dan memakai `.stat-number` `24px`; diperiksa lewat screenshot 360px dan 1280px.
- [x] F5f Ringkas: Profil dan Onboarding
  - Meringkas `ProfileScreen.tsx`, `Onboarding.tsx`, dan `AvatarPicker.tsx` (avatar `64px`, ikon aplikasi apa adanya di Onboarding, tanpa kotak dalam kotak, kondisi disabled non-opacity, jarak form F3); diperiksa lewat screenshot 360px dan 1280px.
- [x] F5g Ringkas: semua modal, dialog, banner
  - Meringkas `Modal.tsx` (`max-w-[420px]`, padding `16px`), `ConfirmDialog.tsx`, `BookFormModal.tsx`, `NoteFormModal.tsx`, `ProgressLogModal.tsx`, modal reset/impor di `ProfileScreen.tsx`, serta banner `App.tsx` dengan footer aksi sticky agar tetap terjangkau saat keyboard muncul; menghapus `font-size: 14px` pada `html` di `src/index.css` agar `1rem = 16px` (`text-xs` 12px, `text-sm` 14px, `p-4` 16px), lalu diperiksa lewat screenshot 360px, 360x420px, dan 1280px.
- [x] F6 Audit keterbacaan teks
  - Menambahkan `<meta name="color-scheme" content="light" />` di `index.html`, aturan `:disabled`, `:-webkit-autofill`, dan `::placeholder` (`--ink-70`) di `src/index.css`, serta memverifikasi seluruh rute, modal, dan dialog pada lebar 360px dan 1280px via Chrome headless (CDP) dengan konversi warna canvas (0 pelanggaran kontras).
- [x] F7 README.md
  - Menulis ulang `README.md` menjadi ~68 baris berisi penjelasan Follion, fitur utama sesuai kode, teknologi, cara menjalankan (`Node >=20`), data dan privasi, cara pasang Android/iOS, deploy Vercel, serta struktur folder tanpa emoji maupun kalimat promosi.
- [x] F8 Verifikasi akhir
  - Lolos `npx tsc --noEmit` dan `npm run build` pada versi `1.2.0`, uji 4 lebar layar (`360`, `390`, `768`, `1280 px`) x 6 rute (0 scroll horizontal dan 0 tab bar menutupi konten), alur tambah buku/progres/catatan/ekspor-impor JSON, mode offline Service Worker di seluruh rute, pemindaian bebas emoji/em-dash/en-dash/gradien/sisa nama lama, serta pembaruan `PROGRESS.md`.
