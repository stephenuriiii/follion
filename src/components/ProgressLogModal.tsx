import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { Book, ProgressLog } from '../types';
import { DatabaseError, saveBookAndLogsAtomic } from '../db/indexedDB';
import {
  addProgressLogToBook,
  clampPage,
  clampPercent,
  createId,
  recalculateBookAfterLogMutation,
  recomputeLogSeries,
  type LogMutationOutcome,
} from '../utils/bookHelpers';
import { isValidYmd, today } from '../utils/dateHelpers';
import { Modal } from './Modal';

interface ProgressLogModalProps {
  open: boolean;
  book: Book;
  existingLogs: readonly ProgressLog[];
  editingLog?: ProgressLog | null;
  onClose: () => void;
  onSaved: (outcome: LogMutationOutcome) => void;
}

type LogInputMode = 'page' | 'percent';

export function ProgressLogModal({
  open,
  book,
  existingLogs,
  editingLog,
  onClose,
  onSaved,
}: ProgressLogModalProps) {
  const hasTotalPages = book.totalPages !== null && book.totalPages > 0;

  const [date, setDate] = useState(today());
  const [mode, setMode] = useState<LogInputMode>(hasTotalPages ? 'page' : 'percent');
  const [valueInput, setValueInput] = useState('');
  const [note, setNote] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;

    if (editingLog) {
      setDate(editingLog.date);
      if (hasTotalPages && editingLog.page !== null) {
        setMode('page');
        setValueInput(String(editingLog.page));
      } else {
        setMode('percent');
        setValueInput(String(editingLog.percent));
      }
      setNote(editingLog.note);
    } else {
      setDate(today());
      setMode(hasTotalPages ? 'page' : 'percent');
      setValueInput(
        hasTotalPages
          ? book.currentPage > 0
            ? String(book.currentPage)
            : ''
          : book.percent > 0
            ? String(book.percent)
            : ''
      );
      setNote('');
    }
    setErrorMsg(null);
  }, [open, editingLog, hasTotalPages, book.currentPage, book.percent]);

  const preview = useMemo(() => {
    const raw = valueInput.trim();
    if (!raw || !isValidYmd(date)) return null;
    const num = Number(raw);
    if (!Number.isFinite(num)) return null;

    const nowIso = editingLog?.createdAt ?? new Date().toISOString();
    const targetId = editingLog?.id ?? '__preview__';

    let targetPage: number | null = null;
    let targetPercent = 0;

    if (mode === 'page' && hasTotalPages && book.totalPages) {
      const p = Math.round(num);
      if (p < 0 || p > book.totalPages) return null;
      targetPage = p;
      targetPercent = clampPercent((p / book.totalPages) * 100);
    } else {
      const pct = Math.round(num);
      if (pct < 0 || pct > 100) return null;
      targetPercent = pct;
      targetPage =
        hasTotalPages && book.totalPages
          ? clampPage(Math.round((pct / 100) * book.totalPages), book.totalPages)
          : null;
    }

    const baseLogs = editingLog
      ? existingLogs.filter((l) => l.id !== editingLog.id)
      : existingLogs;

    const candidate: ProgressLog = {
      id: targetId,
      bookId: book.id,
      date,
      page: targetPage,
      percent: targetPercent,
      pagesRead: 0,
      note: note.trim(),
      createdAt: nowIso,
    };

    const simulated = recomputeLogSeries([...baseLogs, candidate], book.totalPages);
    const entry = simulated.find((l) => l.id === targetId);
    if (!entry) return null;

    return {
      percent: entry.percent,
      page: entry.page,
      pagesRead: entry.pagesRead,
      isCorrection: Boolean(entry.isCorrection),
    };
  }, [valueInput, date, mode, hasTotalPages, book.totalPages, book.id, editingLog, existingLogs, note]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);

    if (!isValidYmd(date)) {
      setErrorMsg('Tanggal log tidak valid.');
      return;
    }

    const raw = valueInput.trim();
    if (!raw) {
      setErrorMsg(
        mode === 'page'
          ? 'Masukkan nomor halaman saat ini.'
          : 'Masukkan persentase progres.'
      );
      return;
    }

    const num = Number(raw);
    if (!Number.isFinite(num)) {
      setErrorMsg('Nilai progres harus berupa angka.');
      return;
    }

    let resolvedPage: number | null = null;
    let resolvedPercent: number | null = null;

    if (mode === 'page' && hasTotalPages && book.totalPages) {
      const p = Math.round(num);
      if (p < 0 || p > book.totalPages) {
        setErrorMsg(`Halaman harus antara 0 sampai ${book.totalPages}.`);
        return;
      }
      resolvedPage = p;
      resolvedPercent = clampPercent((p / book.totalPages) * 100);
    } else {
      const pct = Math.round(num);
      if (pct < 0 || pct > 100) {
        setErrorMsg('Persentase harus antara 0 sampai 100.');
        return;
      }
      resolvedPercent = pct;
      if (hasTotalPages && book.totalPages) {
        resolvedPage = clampPage(
          Math.round((pct / 100) * book.totalPages),
          book.totalPages
        );
      }
    }

    setSaving(true);
    try {
      const nowIso = new Date().toISOString();
      let outcome: LogMutationOutcome;

      if (editingLog) {
        const updatedLogs = existingLogs.map((item) =>
          item.id === editingLog.id
            ? {
                ...item,
                date,
                page: resolvedPage,
                percent: resolvedPercent ?? 0,
                note: note.trim(),
              }
            : item
        );
        outcome = recalculateBookAfterLogMutation(book, updatedLogs, nowIso);
      } else {
        outcome = addProgressLogToBook(
          book,
          existingLogs,
          {
            id: createId('log'),
            bookId: book.id,
            date,
            page: resolvedPage,
            percent: resolvedPercent,
            note,
          },
          nowIso
        );
      }

      await saveBookAndLogsAtomic(outcome.book, outcome.logs);
      onSaved(outcome);
    } catch (err) {
      if (err instanceof DatabaseError) {
        setErrorMsg(err.userMessage);
      } else if (err instanceof Error) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Gagal menyimpan log progres.');
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      title={editingLog ? 'Ubah Log Progres' : 'Catat Progres Membaca'}
      onClose={onClose}
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label
            htmlFor="log-date"
            className="block text-sm font-semibold text-[var(--ink-primary)] mb-1"
          >
            Tanggal
          </label>
          <input
            id="log-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="field-input"
          />
        </div>

        <div>
          <span className="block text-sm font-semibold text-[var(--ink-primary)] mb-1.5">
            Mode pencatatan
          </span>
          {hasTotalPages ? (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setMode('page');
                  setErrorMsg(null);
                }}
                aria-pressed={mode === 'page'}
                className={`min-h-[44px] rounded-[var(--radius-md)] border text-sm font-semibold cursor-pointer ${
                  mode === 'page'
                    ? 'bg-[var(--status-reading)] border-[var(--ink-primary)] text-[var(--ink-primary)]'
                    : 'bg-[var(--surface-card)] border-[var(--border-strong)] text-[var(--ink-secondary)]'
                }`}
              >
                Halaman
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('percent');
                  setErrorMsg(null);
                }}
                aria-pressed={mode === 'percent'}
                className={`min-h-[44px] rounded-[var(--radius-md)] border text-sm font-semibold cursor-pointer ${
                  mode === 'percent'
                    ? 'bg-[var(--status-reading)] border-[var(--ink-primary)] text-[var(--ink-primary)]'
                    : 'bg-[var(--surface-card)] border-[var(--border-strong)] text-[var(--ink-secondary)]'
                }`}
              >
                Persen
              </button>
            </div>
          ) : (
            <p className="text-xs text-[var(--ink-secondary)] bg-[var(--surface-subtle)] border border-[var(--border-subtle)] rounded-[var(--radius-sm)] px-3 py-2 m-0">
              Mode Persen aktif karena jumlah halaman total belum diisi.
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="log-value"
            className="block text-sm font-semibold text-[var(--ink-primary)] mb-1"
          >
            {mode === 'page' && hasTotalPages
              ? `Halaman saat ini (maksimal ${book.totalPages})`
              : 'Persentase saat ini (0 sampai 100)'}
          </label>
          <input
            id="log-value"
            type="number"
            min={0}
            max={mode === 'page' && book.totalPages ? book.totalPages : 100}
            inputMode="numeric"
            autoFocus
            value={valueInput}
            onChange={(e) => {
              setValueInput(e.target.value);
              if (errorMsg) setErrorMsg(null);
            }}
            placeholder={mode === 'page' ? 'Contoh: 120' : 'Contoh: 45'}
            className="field-input"
          />
        </div>

        {preview ? (
          <div
            className={`px-3 py-2.5 rounded-[var(--radius-sm)] border text-sm ${
              preview.isCorrection
                ? 'bg-[var(--warning-bg)] text-[var(--warning-ink)] border-[var(--border-strong)]'
                : 'bg-[var(--surface-subtle)] text-[var(--ink-primary)] border-[var(--border-subtle)]'
            }`}
          >
            {preview.isCorrection ? (
              <p className="m-0 font-semibold">
                Peringatan: nilai lebih kecil dari log sebelumnya, akan dicatat sebagai koreksi mundur ({preview.percent}%).
              </p>
            ) : (
              <p className="m-0">
                {preview.pagesRead > 0
                  ? `Naik ${preview.pagesRead} halaman (${preview.percent}%).`
                  : `Progres tercatat ${preview.percent}%${
                      preview.page !== null ? ` (hal. ${preview.page})` : ''
                    }.`}
              </p>
            )}
          </div>
        ) : null}

        <div>
          <label
            htmlFor="log-note"
            className="block text-sm font-semibold text-[var(--ink-primary)] mb-1"
          >
            Catatan singkat (opsional)
          </label>
          <input
            id="log-note"
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Contoh: Bab 4 selesai sebelum tidur"
            className="field-input"
          />
        </div>

        {errorMsg ? (
          <p
            role="alert"
            className="text-sm px-3 py-2 rounded-[var(--radius-sm)] bg-[var(--danger-bg)] text-[var(--danger-ink)] border border-[var(--danger-border)] m-0"
          >
            {errorMsg}
          </p>
        ) : null}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="btn-secondary"
          >
            Batal
          </button>
          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? 'Menyimpan...' : 'Simpan Log'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
