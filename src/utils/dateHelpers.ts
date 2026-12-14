const BULAN_PENDEK = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

const BULAN_PANJANG = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const YMD_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Mengubah objek Date menjadi string YYYY-MM-DD menggunakan zona waktu lokal.
 * Jangan gunakan toISOString() untuk tanggal harian agar tidak meleset di UTC+7.
 */
export function toLocalYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Mengembalikan tanggal hari ini (waktu lokal) dalam format YYYY-MM-DD. */
export function today(): string {
  return toLocalYmd(new Date());
}

/** Mem-parse YYYY-MM-DD ke objek Date lokal (pukul 00:00) dan menolak tanggal tidak valid. */
export function parseYmd(ymd: string | null | undefined): Date | null {
  if (!ymd) return null;
  const match = YMD_RE.exec(String(ymd).trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

export function isValidYmd(ymd: string | null | undefined): boolean {
  return parseYmd(ymd) !== null;
}

/** Mengembalikan tanggal N hari yang lalu dari tanggal acuan (default hari ini). */
export function daysAgo(days: number, fromYmd?: string): string {
  const base = fromYmd ? parseYmd(fromYmd) : new Date();
  const ref = base ?? new Date();
  const target = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() - days);
  return toLocalYmd(target);
}

/** Menghitung selisih hari bulat (toYmd - fromYmd) secara aman tanpa terpengaruh DST. */
export function diffDays(fromYmd: string, toYmd: string): number {
  const a = parseYmd(fromYmd);
  const b = parseYmd(toYmd);
  if (!a || !b) return 0;
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcB - utcA) / 86_400_000);
}

/** Memformat tanggal YYYY-MM-DD ke tampilan bahasa Indonesia. */
export function formatDateId(
  ymd: string | null | undefined,
  style: 'short' | 'long' | 'numeric' = 'short'
): string {
  const d = parseYmd(ymd);
  if (!d) return '';
  const day = d.getDate();
  const monthIdx = d.getMonth();
  const year = d.getFullYear();
  if (style === 'numeric') {
    return `${String(day).padStart(2, '0')}/${String(monthIdx + 1).padStart(2, '0')}/${year}`;
  }
  const monthName = style === 'long' ? BULAN_PANJANG[monthIdx] : BULAN_PENDEK[monthIdx];
  return `${day} ${monthName ?? ''} ${year}`;
}
