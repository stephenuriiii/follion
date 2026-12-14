import type { Book, BookStatus, ProgressLog } from '../types';
import { isValidYmd, today } from './dateHelpers';

export interface LogMutationOutcome {
  book: Book;
  logs: ProgressLog[];
  suggestMarkRead: boolean;
  suggestedFinishedAt: string | null;
}

export interface StatusChangeCheck {
  requiresConfirmation: boolean;
  confirmReason: 'revert_to_want' | 'fill_full_progress' | null;
  confirmMessage: string | null;
}

export const STATUS_LABELS: Record<BookStatus, string> = {
  want: 'Want to Read',
  reading: 'Reading',
  paused: 'Paused',
  read: 'Read',
};

export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function clampPage(page: number, totalPages: number): number {
  if (!Number.isFinite(page)) return 0;
  return Math.max(0, Math.min(totalPages, Math.round(page)));
}

export function sortLogsChronological(logs: readonly ProgressLog[]): ProgressLog[] {
  return [...logs].sort((a, b) => {
    const byDate = a.date.localeCompare(b.date);
    if (byDate !== 0) return byDate;
    const byCreated = a.createdAt.localeCompare(b.createdAt);
    if (byCreated !== 0) return byCreated;
    return a.id.localeCompare(b.id);
  });
}

/**
 * Menghitung ulang seluruh rangkaian log (percent, pagesRead, isCorrection) secara kronologis.
 * Mengizinkan beberapa log di tanggal yang sama dan menandai koreksi bila halaman/persen turun.
 */
export function recomputeLogSeries(
  logs: readonly ProgressLog[],
  totalPages: number | null
): ProgressLog[] {
  const sorted = sortLogsChronological(logs);
  const hasPages = totalPages !== null && totalPages > 0;
  let prevPage = 0;
  let prevPercent = 0;

  return sorted.map((log) => {
    if (hasPages && log.page !== null) {
      const validPage = clampPage(log.page, totalPages);
      const percent = clampPercent((validPage / totalPages) * 100);
      const isCorrection = validPage < prevPage;
      const pagesRead = Math.max(0, validPage - prevPage);
      prevPage = validPage;
      prevPercent = percent;
      return {
        ...log,
        page: validPage,
        percent,
        pagesRead,
        isCorrection,
      };
    }

    const percent = clampPercent(log.percent);
    const isCorrection = percent < prevPercent;
    prevPercent = percent;
    return {
      ...log,
      page: null,
      percent,
      pagesRead: 0,
      isCorrection,
    };
  });
}

/** Menurunkan currentPage dan percent buku selalu dari log terbaru. */
export function deriveProgressFromLogs(
  logs: readonly ProgressLog[],
  totalPages: number | null
): { currentPage: number; percent: number } {
  if (logs.length === 0) {
    return { currentPage: 0, percent: 0 };
  }
  const recomputed = recomputeLogSeries(logs, totalPages);
  const latest = recomputed[recomputed.length - 1];
  if (!latest) {
    return { currentPage: 0, percent: 0 };
  }
  if (totalPages !== null && totalPages > 0) {
    const currentPage =
      latest.page !== null
        ? clampPage(latest.page, totalPages)
        : clampPage(Math.round((latest.percent / 100) * totalPages), totalPages);
    const percent =
      latest.page !== null
        ? clampPercent((currentPage / totalPages) * 100)
        : clampPercent(latest.percent);
    return { currentPage, percent };
  }
  return { currentPage: 0, percent: clampPercent(latest.percent) };
}

export interface NewProgressInput {
  id: string;
  bookId: string;
  date: string;
  page: number | null;
  percent: number | null;
  note: string;
  createdAt?: string;
}

/** Validasi input log baru sebelum disimpan. */
export function validateLogInput(
  input: NewProgressInput,
  totalPages: number | null
): { ok: true; page: number | null; percent: number } | { ok: false; error: string } {
  if (!isValidYmd(input.date)) {
    return { ok: false, error: 'Tanggal log tidak valid.' };
  }
  if (totalPages !== null && totalPages > 0) {
    if (input.page === null || !Number.isFinite(input.page)) {
      return { ok: false, error: 'Masukkan nomor halaman saat ini.' };
    }
    const pageInt = Math.round(input.page);
    if (pageInt < 0 || pageInt > totalPages) {
      return {
        ok: false,
        error: `Halaman harus antara 0 sampai ${totalPages}.`,
      };
    }
    return {
      ok: true,
      page: pageInt,
      percent: clampPercent((pageInt / totalPages) * 100),
    };
  }

  if (input.percent === null || !Number.isFinite(input.percent)) {
    return { ok: false, error: 'Masukkan persentase progres (0 sampai 100).' };
  }
  const pctInt = Math.round(input.percent);
  if (pctInt < 0 || pctInt > 100) {
    return { ok: false, error: 'Persentase harus antara 0 sampai 100.' };
  }
  return { ok: true, page: null, percent: pctInt };
}

/**
 * Menambahkan log baru, menghitung ulang rangkaian log dan progres buku,
 * serta menerapkan aturan transisi status otomatis (kecuali 100% yang perlu konfirmasi).
 */
export function addProgressLogToBook(
  book: Book,
  existingLogs: readonly ProgressLog[],
  input: NewProgressInput,
  nowIso: string = new Date().toISOString()
): LogMutationOutcome {
  const validated = validateLogInput(input, book.totalPages);
  if (!validated.ok) {
    throw new Error(validated.error);
  }

  const hadLogsBefore = existingLogs.length > 0;
  const newLog: ProgressLog = {
    id: input.id,
    bookId: book.id,
    date: input.date,
    page: validated.page,
    percent: validated.percent,
    pagesRead: 0,
    isCorrection: false,
    note: input.note.trim(),
    createdAt: input.createdAt ?? nowIso,
  };

  const recomputed = recomputeLogSeries([...existingLogs, newLog], book.totalPages);
  const derived = deriveProgressFromLogs(recomputed, book.totalPages);

  let nextStatus: BookStatus = book.status;
  let nextStartedAt = book.startedAt;

  if (book.status === 'want' && !hadLogsBefore) {
    nextStatus = 'reading';
    nextStartedAt = input.date;
  } else if (book.status === 'want') {
    nextStatus = 'reading';
    nextStartedAt = nextStartedAt ?? input.date;
  } else if (book.status === 'paused') {
    nextStatus = 'reading';
    nextStartedAt = nextStartedAt ?? input.date;
  }

  const latest = recomputed[recomputed.length - 1];
  const suggestMarkRead = derived.percent >= 100 && nextStatus !== 'read';

  return {
    book: {
      ...book,
      status: nextStatus,
      startedAt: nextStartedAt,
      currentPage: derived.currentPage,
      percent: derived.percent,
      updatedAt: nowIso,
    },
    logs: recomputed,
    suggestMarkRead,
    suggestedFinishedAt: suggestMarkRead ? (latest?.date ?? input.date) : null,
  };
}

/**
 * Menghitung ulang progres buku setelah log diedit atau dihapus.
 * Tidak mengubah status Read secara diam-diam.
 */
export function recalculateBookAfterLogMutation(
  book: Book,
  updatedLogs: readonly ProgressLog[],
  nowIso: string = new Date().toISOString()
): LogMutationOutcome {
  const recomputed = recomputeLogSeries(updatedLogs, book.totalPages);
  const derived = deriveProgressFromLogs(recomputed, book.totalPages);
  const latest = recomputed[recomputed.length - 1];
  const suggestMarkRead = derived.percent >= 100 && book.status !== 'read';

  return {
    book: {
      ...book,
      currentPage: derived.currentPage,
      percent: derived.percent,
      updatedAt: nowIso,
    },
    logs: recomputed,
    suggestMarkRead,
    suggestedFinishedAt: suggestMarkRead ? (latest?.date ?? today()) : null,
  };
}

/** Menghitung ulang log & progres saat totalPages buku diubah di editor. */
export function recalculateBookForTotalPages(
  book: Book,
  existingLogs: readonly ProgressLog[],
  newTotalPages: number | null,
  nowIso: string = new Date().toISOString()
): { book: Book; logs: ProgressLog[] } {
  const normalizedTotal =
    newTotalPages !== null && Number.isFinite(newTotalPages) && newTotalPages > 0
      ? Math.round(newTotalPages)
      : null;
  const recomputed = recomputeLogSeries(existingLogs, normalizedTotal);
  const derived = deriveProgressFromLogs(recomputed, normalizedTotal);

  return {
    book: {
      ...book,
      totalPages: normalizedTotal,
      currentPage: derived.currentPage,
      percent: derived.percent,
      updatedAt: nowIso,
    },
    logs: recomputed,
  };
}

/** Mengecek apakah perubahan status manual membutuhkan dialog konfirmasi pengguna. */
export function checkManualStatusChange(
  book: Book,
  nextStatus: BookStatus
): StatusChangeCheck {
  if (nextStatus === book.status) {
    return {
      requiresConfirmation: false,
      confirmReason: null,
      confirmMessage: null,
    };
  }

  if (
    nextStatus === 'want' &&
    (book.status === 'reading' || book.status === 'read')
  ) {
    return {
      requiresConfirmation: true,
      confirmReason: 'revert_to_want',
      confirmMessage:
        'Kembalikan status buku ke Want to Read? Riwayat log bacaan tidak akan dihapus.',
    };
  }

  if (nextStatus === 'read' && book.percent < 100) {
    return {
      requiresConfirmation: true,
      confirmReason: 'fill_full_progress',
      confirmMessage:
        'Tandai buku selesai dibaca (Read) dan isi progres menjadi 100%?',
    };
  }

  return {
    requiresConfirmation: false,
    confirmReason: null,
    confirmMessage: null,
  };
}

/** Menerapkan perubahan status manual tanpa menghapus log yang sudah ada. */
export function applyManualStatusChange(
  book: Book,
  nextStatus: BookStatus,
  options?: {
    fillFullProgress?: boolean;
    date?: string;
    nowIso?: string;
  }
): Book {
  const refDate = options?.date ?? today();
  const nowIso = options?.nowIso ?? new Date().toISOString();

  if (nextStatus === 'reading') {
    return {
      ...book,
      status: 'reading',
      startedAt: book.startedAt ?? refDate,
      updatedAt: nowIso,
    };
  }

  if (nextStatus === 'read') {
    const fillFull = options?.fillFullProgress ?? false;
    const nextPercent = fillFull ? 100 : book.percent;
    const nextCurrentPage =
      fillFull && book.totalPages !== null && book.totalPages > 0
        ? book.totalPages
        : book.currentPage;

    return {
      ...book,
      status: 'read',
      percent: nextPercent,
      currentPage: nextCurrentPage,
      startedAt: book.startedAt ?? refDate,
      finishedAt: book.finishedAt ?? refDate,
      updatedAt: nowIso,
    };
  }

  return {
    ...book,
    status: nextStatus,
    updatedAt: nowIso,
  };
}

/** Menjumlahkan pagesRead per tanggal (mendukung beberapa log pada tanggal yang sama). */
export function aggregatePagesReadByDate(
  logs: readonly ProgressLog[]
): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const log of logs) {
    if (!isValidYmd(log.date)) continue;
    totals[log.date] = (totals[log.date] ?? 0) + Math.max(0, log.pagesRead);
  }
  return totals;
}

/** Membuat ID unik baru untuk buku, log, atau catatan. */
export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

/** Menormalkan teks untuk pencarian (tanpa pembeda huruf besar/kecil dan tanpa tanda aksen). */
export function normalizeSearchText(text: string): string {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function matchesBookQuery(
  book: Pick<Book, 'title' | 'author'>,
  rawQuery: string
): boolean {
  const q = normalizeSearchText(rawQuery);
  if (!q) return true;
  return (
    normalizeSearchText(book.title).includes(q) ||
    normalizeSearchText(book.author).includes(q)
  );
}

const COVER_PALETTE = [
  '#BCE0FF',
  '#C5ADED',
  '#FFC8DD',
  '#A2D2FF',
  '#FBABEB',
] as const;

/** Memilih warna solid dari palet secara deterministik berdasarkan hash judul. */
export function getCoverPaletteColor(title: string): string {
  const text = (title || 'bookqu').trim().toLowerCase();
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) {
    hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  }
  return COVER_PALETTE[hash % COVER_PALETTE.length] ?? COVER_PALETTE[0];
}

/** Mengambil maksimal 2 inisial huruf/angka dari judul buku untuk placeholder sampul. */
export function getTitleInitials(title: string): string {
  const words = String(title || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'BK';
  if (words.length === 1) {
    return words[0]!.slice(0, 2).toUpperCase();
  }
  const first = words[0]!.charAt(0);
  const second = words[1]!.charAt(0);
  return `${first}${second}`.toUpperCase();
}
