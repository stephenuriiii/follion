# PROGRESS - bookqu

## 1. Konteks Proyek dan Tujuan

- Folder kerja lokal: `D:\bookqu`
- Proyek ini memodernisasi proyek lama satu file HTML ("Book Tracker" / Catatan Buku) menjadi Progressive Web App (PWA) multi-file bernama **bookqu**.
- Fokus **Prompt 1** (selesai): fondasi proyek (audit proyek lama, setup Vite + React 19 + TypeScript strict + Tailwind CSS v4, design system, wrapper IndexedDB, logika inti murni, ikon dan PWA shell, splash GSAP, onboarding satu pengguna, persiapan repositori GitHub, dan `PROGRESS.md`).
- Fokus **Prompt 2** (berikutnya): implementasi seluruh layar fitur penuh (Daftar Buku dan filter/tambah/edit, Detail Buku dengan log progres dan catatan/kutipan, Jurnal bacaan, Statistik dan streak, Profil dengan ekspor SheetJS/JSON, cadangan, dan tombol instalasi PWA).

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
   - Memakai system font stack (`--font-sans`) tanpa CDN dan tanpa file font eksternal sehingga aplikasi 100% bisa berjalan offline sejak kunjungan pertama dan ukuran bundle CSS tetap kecil (~5.02 KB gzip).
3. **Splash Screen dan Gambar Startup iOS**:
   - Splash awal memakai CSS inline `#boot-splash` di `index.html` berlatar warna tema `#C5ADED` dengan ikon `/icons/icon-192.png` agar muncul instan sebelum JS dieksekusi.
   - Komponen `Splash` menggunakan GSAP 3 core (`gsap.to`) berdurasi 450 ms untuk memudarkan `#boot-splash` setelah database terbuka, dan langsung menghapus elemen tanpa animasi jika `prefers-reduced-motion: reduce` aktif.
   - Gambar startup khusus iOS (`apple-touch-startup-image`) sengaja dilewati untuk menjaga ukuran repositori dan build tetap ringan (tetap menyertakan `apple-touch-icon` 180x180 solid tanpa transparansi).
4. **Pembaruan Service Worker (`public/sw.js` dan `src/utils/pwa.ts`)**:
   - Ditulis manual tanpa Workbox dengan strategi cache-first untuk `/assets/*`, network-first berfallback cache `/index.html` untuk navigasi, dan pembersihan cache versi lama pada event `activate`.
   - Service worker hanya didaftarkan di mode produksi (`import.meta.env.PROD`).
   - Tidak memanggil `skipWaiting()` otomatis saat `install`: jika versi baru terdeteksi (`waiting`), muncul banner "Versi baru tersedia" dengan tombol "Muat Ulang" yang memeriksa apakah fokus pengguna sedang berada di elemen input/form agar pengisian form tidak terpotong paksa.
5. **Struktur Modul Tambahan yang Disempurnakan**:
   - Menambahkan `src/utils/pwa.ts` untuk memusatkan pendaftaran SW produksi, deteksi iOS, tangkapan `beforeinstallprompt`, dan permintaan `navigator.storage.persist()` agar mudah dipakai di layar Profil pada Prompt 2.
   - Menambahkan `src/vite-env.d.ts` untuk dukungan tipe `import.meta.env` di TypeScript strict.
   - Menambahkan `src/components/ScreenPlaceholders.tsx` sebagai placeholder polos yang dimuat secara `React.lazy` oleh `App.tsx`, siap diganti komponen layar fitur penuh pada Prompt 2.
6. **Dependensi**:
   - Runtime: `react`, `react-dom` (React 19), `lucide-react` (impor per ikon), `gsap` (core saja), `xlsx` (hanya akan dimuat via dynamic `import('xlsx')` di Prompt 2).
   - Dev: `vite`, `@vitejs/plugin-react`, `typescript` (~5.8), `tailwindcss`, `@tailwindcss/vite`, `@types/react`, `@types/react-dom`, `sharp` (hanya untuk skrip manual `scripts/make-icons.mjs`, bukan bagian dari `npm run build`).
7. **Migrasi Data Lama**:
   - Menyediakan `migrateLegacyLocalStorageOnce()` di `src/db/indexedDB.ts` yang berjalan satu kali apabila origin sama masih memiliki `bookTrackerProfiles_v1` atau `bookTrackerData_v1` di `localStorage` dan store `books` di IndexedDB masih kosong.
   - Catatan: jika proyek lama dibuka lewat `file://` dan `bookqu` di-deploy ke Vercel (`https://...`), origin berbeda sehingga `localStorage` lama tidak bisa dibaca otomatis oleh browser. Untuk kasus beda origin, impor JSON lama dapat dipertimbangkan di Prompt 2 jika diperlukan.

## 5. Hasil Audit Proyek Lama

Berkas lama yang diaudit dan dipindahkan ke `legacy/`:
- `legacy/book-tracker.html` (3702 baris, 190 KB, single-file HTML/CSS/JS)
- `legacy/DESIGN.md`
- `legacy/README.md`
- `legacy/book-test-data - Test Data(2).csv`

Ringkasan fitur lama:
- Multi-profil lokal (`bookTrackerProfiles_v1`), migrasi dari `bookTrackerData_v1`.
- Daftar buku (`tbr`, `reading`, `read`, `dnf`), prioritas TBR (`next`, `someday`), format (`physical`, `ebook`, `audiobook`), kepemilikan, rak (`shelves`), tag genre/mood, seri, rating 0-5, catatan, kutipan, cover URL atau upload JPEG base64 max 200 KB.
- Pencarian metadata ISBN/judul via Open Library, Google Books, iTunes JSONP, dan bulk import CSV/ISBN.
- Log harian (`readingLog` dan `listenLog`), kalender bulanan, grafik 30 hari SVG/tabel, target tahunan, streak, tantangan bingo/checklist, Top 5, perbandingan antar profil, export/import JSON, mode pilih massal dengan undo 8 detik.

Skema `localStorage` lama:
- Kunci utama: `bookTrackerProfiles_v1` berisi `{ activeId, profiles: [{ id, name, emoji, color, created, lastBackupAt, lastBackupBookCount, readingGoals, data: { books, challenges } }] }`.
- Kunci pre-profil: `bookTrackerData_v1` berisi `{ books, challenges }`.

Bug dan ketidaksesuaian logika yang ditemukan di `legacy/book-tracker.html`:
1. **Sinkronisasi progres dan log (`syncLogProgress` / `setLogEntry`)**:
   - `readingLog` menyimpan delta halaman harian yang digabung per hari oleh `normalizeLog` (maks 1 entri per tanggal), sehingga urutan multi-sesi di hari yang sama hilang.
   - `syncLogProgress` hanya menaikkan `book.progress` (`if (pct > book.progress)`) dan tidak pernah menurunkannya jika log dikurangi atau dihapus.
   - `setLogEntry` hanya memperbarui `book.progress` apabila nilainya tepat sama dengan `before`; jika pengguna pernah menggeser slider manual, `progress` nyangkut dan tidak sinkron dengan log.
   - Mengubah total halaman (`pages`) lewat modal edit buku tidak menghitung ulang persentase progres dari log yang sudah ada.
   - Mengubah status ke `read` lewat tombol cepat atau bulk memaksa `progress = 100` tanpa menyinkronkan log, dan mengembalikan status ke `tbr` atau `reading` membiarkan `progress` tetap 100 serta `dateFinished` tetap terisi.
2. **Penanganan tanggal**:
   - `daysBetween` membagi selisih timestamp `Date` lokal dengan `86400000` (berisiko meleset di zona waktu dengan DST; di `bookqu` memakai `Date.UTC` pada komponen YYYY-MM-DD).
   - `markBackedUp` memakai `toISOString()` untuk timestamp (aman untuk timestamp ISO, tetapi harus dipisahkan tegas dari tanggal harian lokal agar tidak tertukar di UTC+7 sebelum pukul 07.00).
3. **Penyimpanan dan penghapusan data**:
   - Seluruh profil beserta gambar sampul base64 (`coverData`) disimpan dalam satu string JSON di `localStorage` (batas ~5 MB), memperlambat serialisasi dan rawan `QuotaExceededError`.
   - Saat penyimpanan gagal karena kuota penuh, array in-memory `data.books` sudah terlanjur termodifikasi saat hapus buku sehingga status memori dan storage tidak konsisten.
   - `undoDelete` dibatalkan oleh aksi penyimpanan apa pun (`saveCount` bertambah), termasuk aksi kecil seperti mengganti target tahunan atau ekspor.
4. **Ketergantungan jaringan dan UX**:
   - `itunesJsonp` menyisipkan tag `<script>` eksternal ke `<head>`, kurang aman terhadap CSP dan tidak cocok untuk PWA offline-first.
   - Dialog konfirmasi dan tantangan menggunakan `alert`/`confirm`/`prompt` native yang memblokir thread.

## 6. Model Data (`src/types.ts` dan `src/db/indexedDB.ts`)

Database IndexedDB: `bookqu-db` (versi `1`).

1. **`books`** (keyPath: `id`, index: `status`, `updatedAt`):
   - `id`, `title`, `author`, `totalPages` (`number | null`), `genre`, `publisher`, `year` (`number | null`), `isbn`, `synopsis`
   - `status` (`want` | `reading` | `paused` | `read`), `currentPage` (`number`), `percent` (`0..100`), `rating` (`1..5 | null`)
   - `startedAt`, `finishedAt` (`YYYY-MM-DD` lokal atau `null`), `createdAt`, `updatedAt`
2. **`covers`** (keyPath: `bookId`):
   - `bookId`, `blob` (`Blob` hasil kompresi sisi klien maks sisi terpanjang 600px)
3. **`progressLogs`** (keyPath: `id`, index: `bookId`, `date`):
   - `id`, `bookId`, `date` (`YYYY-MM-DD` lokal), `page` (`number | null`), `percent` (`0..100`), `pagesRead` (`number >= 0`), `isCorrection` (`boolean` opsional), `note`, `createdAt`
4. **`notes`** (keyPath: `id`, index: `bookId`, `createdAt`):
   - `id`, `bookId`, `type` (`note` | `quote`), `text`, `page` (`number | null`), `favorite` (`boolean`), `createdAt`, `updatedAt`
5. **`settings`** (keyPath: `key`):
   - `profile`: `{ name, purpose, createdAt, onboarded }`
   - `yearlyGoal`: `{ year, target }`
   - `storagePersisted`: `boolean`
   - `legacyMigrated`: `boolean`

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
      BottomNav.tsx
      ConfirmDialog.tsx
      CoverImage.tsx
      Modal.tsx
      Onboarding.tsx
      ScreenPlaceholders.tsx
      Splash.tsx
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
- [x] Langkah 3: Buat design system di `src/index.css` dengan palet pastel, tinta gelap kontras WCAG AA, token jarak/radius/bayangan, `prefers-reduced-motion`, target sentuh 44px, tata letak mobile bottom nav & desktop rail
- [x] Langkah 4: Buat model data `src/types.ts` dan wrapper IndexedDB `src/db/indexedDB.ts` dengan penghapusan atomik dan migrasi sekali jalan
- [x] Langkah 5: Buat logika inti murni (`dateHelpers.ts`, `bookHelpers.ts`, `imageHelpers.ts`, `streakLogic.ts`, `router.ts`, `pwa.ts`)
- [x] Langkah 6: Buat ikon PWA lewat `scripts/make-icons.mjs`, `manifest.json`, `sw.js`, `index.html` dengan splash inline, dan komponen `Splash` dengan GSAP
- [x] Langkah 7: Buat `Onboarding`, `BottomNav`, `StatusBadge`, `CoverImage`, `ConfirmDialog`, `Modal`, dan kerangka `App.tsx` dengan lazy placeholder
- [x] Langkah 8: Buat `.gitignore`, `.gitattributes`, `README.md`, pemeriksaan kapitalisasi, path absolut, bebas emoji/em-dash/en-dash, dan inisialisasi git + commit lokal
- [x] Langkah 9: Buat dan mutakhirkan `PROGRESS.md` serta verifikasi `tsc --noEmit` dan `npm run build`

### Prompt 2 (Layar Fitur - belum dikerjakan)
- [ ] Layar Buku (`#/`) : daftar buku, pencarian, filter status, tambah dan edit buku, unggah sampul terkompresi
- [ ] Layar Detail Buku (`#/book/:id`) : tampilkan info lengkap, log progres (tambah/edit/hapus log, konfirmasi 100% ke Read, konfirmasi balik ke Want to Read), catatan dan kutipan
- [ ] Layar Jurnal (`#/journal`) : linimasa log progres harian, penjumlahan halaman per tanggal, daftar kutipan favorit
- [ ] Layar Statistik (`#/stats`) : ringkasan bacaan, target tahunan (`yearlyGoal`), streak (`calculateReadingStreak`), grafik/tabel ringan tanpa library chart
- [ ] Layar Profil (`#/profile`) : edit nama/tujuan, status `storagePersisted`, tombol Install PWA (`beforeinstallprompt`) dan petunjuk manual iOS, ekspor Excel via dynamic `import('xlsx')`, ekspor/impor cadangan JSON, pembersihan data
- [ ] Uji menyeluruh semua alur fitur, `npx tsc --noEmit`, `npm run build`, dan perbarui `PROGRESS.md`

## 9. Log Pekerjaan

- **2026-12-14**:
  - Membaca penuh `book-tracker.html` (3702 baris), `README.md`, `DESIGN.md`, dan `book-test-data - Test Data(2).csv`, lalu memindahkannya ke `legacy/`.
  - Menyiapkan proyek Vite 6 + React 19 + TypeScript 5.8 strict + Tailwind CSS v4 + Lucide React + GSAP 3 + xlsx + sharp (dev).
  - Menjalankan `scripts/make-icons.mjs` untuk membuat 6 aset ikon PWA di `public/icons/`.
  - Mengimplementasikan `src/index.css`, `src/types.ts`, `src/db/indexedDB.ts`, seluruh modul di `src/utils/`, komponen dasar di `src/components/`, `src/App.tsx`, `src/main.tsx`, `index.html`, `public/manifest.json`, `public/sw.js`, dan `vercel.json`.
  - Verifikasi `npx tsc --noEmit` dan `npm run build` berhasil (0 error).
  - Verifikasi pratinjau produksi di browser pada `http://localhost:4173/`: splash hilang, onboarding tersimpan ke IndexedDB, navigasi hash dan reload persisten bekerja, `manifest.json` dan `sw.js` merespons HTTP 200 OK.
  - Verifikasi pemindaian bebas emoji, em dash, en dash, dan path Windows absolut di seluruh berkas sumber dan konfigurasi.
  - Menyiapkan `.gitignore`, `.gitattributes`, `README.md`, inisialisasi Git (`main`), dan commit lokal.

## 10. Masalah yang Diketahui / Catatan Pengujian

- Pada pengujian otomatis lewat subagent `webview_browser`, evaluasi JS langsung (`navigator.serviceWorker.controller`) dan simulasi mode offline (`setOffline`) tidak tersedia di API subagent tersebut. Pengguna disarankan memeriksa satu kali di Chrome DevTools (Application -> Service Workers -> centang Offline lalu reload) untuk konfirmasi visual tambahan bila diperlukan.

## 11. Langkah Berikutnya (Untuk Prompt 2)

1. Jalankan Protokol Lanjut: baca `PROGRESS.md`, cek struktur folder, jalankan `npx tsc --noEmit` dan `npm run build`.
2. Gantikan placeholder di `src/components/ScreenPlaceholders.tsx` dengan layar fitur nyata yang dimuat secara lazy di `src/App.tsx`.
3. Gunakan helper yang sudah siap pakai di `src/db/indexedDB.ts`, `src/utils/bookHelpers.ts`, `src/utils/dateHelpers.ts`, `src/utils/imageHelpers.ts`, `src/utils/streakLogic.ts`, `src/utils/router.ts`, dan `src/utils/pwa.ts`, serta komponen `StatusBadge`, `CoverImage`, `ConfirmDialog`, dan `Modal`.
4. Muat library `xlsx` hanya lewat `await import('xlsx')` di handler ekspor pada layar Profil.
