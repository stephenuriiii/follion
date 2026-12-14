import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { ChevronDown, ChevronUp, Trash2, Upload } from 'lucide-react';
import type { Book, BookStatus } from '../types';
import {
  DatabaseError,
  getCover,
  getProgressLogsByBook,
  saveBookWithCoverAtomic,
  type CoverWriteAction,
} from '../db/indexedDB';
import {
  applyManualStatusChange,
  checkManualStatusChange,
  createId,
  recalculateBookForTotalPages,
  STATUS_LABELS,
} from '../utils/bookHelpers';
import { isValidYmd, today } from '../utils/dateHelpers';
import {
  compressCoverImage,
  createManagedObjectUrl,
  ImageValidationError,
  revokeManagedObjectUrl,
} from '../utils/imageHelpers';
import { ConfirmDialog } from './ConfirmDialog';
import { DateField, Field, SelectField } from './FormFields';
import { Modal } from './Modal';

interface BookFormModalProps {
  open: boolean;
  book?: Book | null;
  onClose: () => void;
  onSaved: (savedBook: Book) => void;
}

const STATUS_LIST: readonly BookStatus[] = ['want', 'reading', 'paused', 'read'];

export function BookFormModal({
  open,
  book,
  onClose,
  onSaved,
}: BookFormModalProps) {
  const isEditing = Boolean(book);

  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [totalPagesInput, setTotalPagesInput] = useState('');
  const [genre, setGenre] = useState('');
  const [status, setStatus] = useState<BookStatus>('want');
  const [rating, setRating] = useState<number | null>(null);
  const [startedAt, setStartedAt] = useState('');
  const [finishedAt, setFinishedAt] = useState('');
  const [synopsis, setSynopsis] = useState('');
  const [publisher, setPublisher] = useState('');
  const [yearInput, setYearInput] = useState('');
  const [isbn, setIsbn] = useState('');
  const [showExtra, setShowExtra] = useState(false);

  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | null>(null);
  const [newCoverBlob, setNewCoverBlob] = useState<Blob | null>(null);
  const [coverRemoved, setCoverRemoved] = useState(false);
  const [coverProcessing, setCoverProcessing] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [pendingConfirm, setPendingConfirm] = useState<{
    message: string;
    fillFullProgress: boolean;
  } | null>(null);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    let activeUrl: string | null = null;

    setTitle(book?.title ?? '');
    setAuthor(book?.author ?? '');
    setTotalPagesInput(book?.totalPages != null ? String(book.totalPages) : '');
    setGenre(book?.genre ?? '');
    setStatus(book?.status ?? 'want');
    setRating(book?.rating ?? null);
    setStartedAt(book?.startedAt ?? '');
    setFinishedAt(book?.finishedAt ?? '');
    setSynopsis(book?.synopsis ?? '');
    setPublisher(book?.publisher ?? '');
    setYearInput(book?.year != null ? String(book.year) : '');
    setIsbn(book?.isbn ?? '');
    setShowExtra(Boolean(book?.publisher || book?.year || book?.isbn));

    setNewCoverBlob(null);
    setCoverRemoved(false);
    setCoverPreviewUrl(null);
    setErrorMsg(null);
    setPendingConfirm(null);

    if (book) {
      void getCover(book.id).then((blob) => {
        if (cancelled || !blob) return;
        activeUrl = createManagedObjectUrl(blob);
        setCoverPreviewUrl(activeUrl);
      });
    }

    return () => {
      cancelled = true;
      if (activeUrl) {
        revokeManagedObjectUrl(activeUrl);
      }
    };
  }, [open, book]);

  function replacePreviewUrl(nextUrl: string | null) {
    setCoverPreviewUrl((prev) => {
      if (prev) revokeManagedObjectUrl(prev);
      return nextUrl;
    });
  }

  async function handleCoverChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setCoverProcessing(true);
    setErrorMsg(null);
    try {
      const compressed = await compressCoverImage(file);
      const url = createManagedObjectUrl(compressed);
      setNewCoverBlob(compressed);
      setCoverRemoved(false);
      replacePreviewUrl(url);
    } catch (err) {
      if (err instanceof ImageValidationError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Gagal memproses gambar sampul.');
      }
    } finally {
      setCoverProcessing(false);
    }
  }

  function handleRemoveCover() {
    setNewCoverBlob(null);
    setCoverRemoved(true);
    replacePreviewUrl(null);
  }

  function handleStatusSelect(nextStatus: BookStatus) {
    setStatus(nextStatus);
    const todayDate = today();
    if (nextStatus === 'reading' && !startedAt) {
      setStartedAt(todayDate);
    }
    if (nextStatus === 'read') {
      if (!startedAt) setStartedAt(todayDate);
      if (!finishedAt) setFinishedAt(todayDate);
    }
  }

  function validateInputs(): {
    ok: true;
    totalPages: number | null;
    year: number | null;
  } | { ok: false; message: string } {
    if (!title.trim()) {
      return { ok: false, message: 'Judul buku wajib diisi.' };
    }

    let totalPages: number | null = null;
    if (totalPagesInput.trim()) {
      const parsed = Number(totalPagesInput.trim());
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 99999) {
        return {
          ok: false,
          message: 'Jumlah halaman harus berupa angka bulat minimal 1.',
        };
      }
      totalPages = parsed;
    }

    let year: number | null = null;
    if (yearInput.trim()) {
      const parsedYear = Number(yearInput.trim());
      if (!Number.isInteger(parsedYear) || parsedYear < 1000 || parsedYear > 2100) {
        return { ok: false, message: 'Tahun terbit tidak valid (1000 sampai 2100).' };
      }
      year = parsedYear;
    }

    if (startedAt && !isValidYmd(startedAt)) {
      return { ok: false, message: 'Tanggal mulai tidak valid.' };
    }
    if (finishedAt && !isValidYmd(finishedAt)) {
      return { ok: false, message: 'Tanggal selesai tidak valid.' };
    }

    return { ok: true, totalPages, year };
  }

  async function persistBook(fillFullProgress: boolean) {
    const validated = validateInputs();
    if (!validated.ok) {
      setErrorMsg(validated.message);
      return;
    }

    setSaving(true);
    setErrorMsg(null);

    try {
      const nowIso = new Date().toISOString();
      const baseBook: Book = book
        ? {
            ...book,
            title: title.trim(),
            author: author.trim(),
            genre: genre.trim(),
            publisher: publisher.trim(),
            year: validated.year,
            isbn: isbn.trim(),
            synopsis: synopsis.trim(),
            rating: status === 'read' ? rating : null,
            startedAt: startedAt || null,
            finishedAt: finishedAt || null,
            updatedAt: nowIso,
          }
        : {
            id: createId('bk'),
            title: title.trim(),
            author: author.trim(),
            totalPages: validated.totalPages,
            genre: genre.trim(),
            publisher: publisher.trim(),
            year: validated.year,
            isbn: isbn.trim(),
            synopsis: synopsis.trim(),
            status,
            currentPage: 0,
            percent: 0,
            rating: status === 'read' ? rating : null,
            startedAt: startedAt || null,
            finishedAt: finishedAt || null,
            createdAt: nowIso,
            updatedAt: nowIso,
          };

      let finalBook = baseBook;
      let updatedLogs = undefined;

      if (book && book.totalPages !== validated.totalPages) {
        const existingLogs = await getProgressLogsByBook(book.id);
        const recalc = recalculateBookForTotalPages(
          baseBook,
          existingLogs,
          validated.totalPages,
          nowIso
        );
        finalBook = recalc.book;
        updatedLogs = recalc.logs;
      }

      if (!book || book.status !== status) {
        finalBook = applyManualStatusChange(finalBook, status, {
          fillFullProgress: book ? fillFullProgress : status === 'read',
          nowIso,
        });
        if (startedAt) finalBook.startedAt = startedAt;
        if (finishedAt) finalBook.finishedAt = finishedAt;
      }

      const coverAction: CoverWriteAction = newCoverBlob
        ? { type: 'put', blob: newCoverBlob }
        : coverRemoved
          ? { type: 'delete' }
          : { type: 'keep' };

      await saveBookWithCoverAtomic(finalBook, coverAction, updatedLogs);
      onSaved(finalBook);
    } catch (err) {
      if (err instanceof DatabaseError) {
        setErrorMsg(err.userMessage);
      } else {
        setErrorMsg('Gagal menyimpan buku. Coba lagi.');
      }
    } finally {
      setSaving(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validated = validateInputs();
    if (!validated.ok) {
      setErrorMsg(validated.message);
      return;
    }

    if (book && book.status !== status) {
      const check = checkManualStatusChange(book, status);
      if (check.requiresConfirmation && check.confirmMessage) {
        setPendingConfirm({
          message: check.confirmMessage,
          fillFullProgress: check.confirmReason === 'fill_full_progress',
        });
        return;
      }
    }

    void persistBook(false);
  }

  return (
    <>
      <Modal
        open={open}
        title={isEditing ? 'Ubah Buku' : 'Tambah Buku'}
        onClose={onClose}
      >
        <form onSubmit={handleSubmit} noValidate className="form-stack">
          <div>
            <span className="block text-xs font-semibold text-[var(--ink)] mb-1">
              Sampul buku
            </span>
            <div className="flex items-center gap-3">
              {coverPreviewUrl ? (
                <img
                  src={coverPreviewUrl}
                  alt="Pratinjau sampul"
                  className="w-14 h-20 object-cover rounded-[var(--radius-sm)] border border-[var(--beige)] shrink-0"
                />
              ) : (
                <div className="w-14 h-20 flex items-center justify-center rounded-[var(--radius-sm)] border border-dashed border-[var(--ink-50)] bg-[var(--beige)] text-[11px] font-medium text-[var(--ink)] text-center px-1 shrink-0">
                  Tanpa gambar
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <label className="btn-secondary btn-sm cursor-pointer">
                  <Upload size={14} strokeWidth={2} aria-hidden="true" />
                  <span>
                    {coverProcessing
                      ? 'Memproses...'
                      : coverPreviewUrl
                        ? 'Ganti sampul'
                        : 'Unggah sampul'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleCoverChange}
                    disabled={coverProcessing || saving}
                    className="sr-only"
                  />
                </label>
                {coverPreviewUrl ? (
                  <button
                    type="button"
                    onClick={handleRemoveCover}
                    disabled={saving}
                    className="btn-outline btn-sm"
                  >
                    <Trash2 size={14} strokeWidth={2} aria-hidden="true" />
                    <span>Hapus</span>
                  </button>
                ) : null}
              </div>
            </div>
          </div>

          <Field id="book-title" label="Judul buku" required>
            <input
              id="book-title"
              type="text"
              required
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="Contoh: Bumi Manusia"
              className="field-input"
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field id="book-author" label="Penulis">
              <input
                id="book-author"
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="Nama penulis"
                className="field-input"
              />
            </Field>

            <Field id="book-pages" label="Jumlah halaman total">
              <input
                id="book-pages"
                type="number"
                min={1}
                max={99999}
                inputMode="numeric"
                value={totalPagesInput}
                onChange={(e) => setTotalPagesInput(e.target.value)}
                placeholder="Kosongkan jika pakai persen"
                className="field-input"
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field id="book-genre" label="Genre">
              <input
                id="book-genre"
                type="text"
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                placeholder="Fiksi, Sejarah, Sains..."
                className="field-input"
              />
            </Field>

            <Field id="book-status" label="Status">
              <SelectField
                id="book-status"
                value={status}
                onChange={(e) => handleStatusSelect(e.target.value as BookStatus)}
              >
                {STATUS_LIST.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABELS[s]}
                  </option>
                ))}
              </SelectField>
            </Field>
          </div>

          {status === 'read' ? (
            <Field id="book-rating" label="Rating">
              <SelectField
                id="book-rating"
                value={rating !== null ? String(rating) : ''}
                onChange={(e) =>
                  setRating(e.target.value ? Number(e.target.value) : null)
                }
              >
                <option value="">Belum diberi rating</option>
                <option value="5">5 dari 5</option>
                <option value="4">4 dari 5</option>
                <option value="3">3 dari 5</option>
                <option value="2">2 dari 5</option>
                <option value="1">1 dari 5</option>
              </SelectField>
            </Field>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field id="book-started" label="Tanggal mulai">
              <DateField
                id="book-started"
                value={startedAt}
                onChange={(e) => setStartedAt(e.target.value)}
              />
            </Field>

            <Field id="book-finished" label="Tanggal selesai">
              <DateField
                id="book-finished"
                value={finishedAt}
                onChange={(e) => setFinishedAt(e.target.value)}
              />
            </Field>
          </div>

          <Field id="book-synopsis" label="Ringkasan atau info singkat">
            <textarea
              id="book-synopsis"
              rows={3}
              value={synopsis}
              onChange={(e) => setSynopsis(e.target.value)}
              placeholder="Catatan ringkas tentang isi buku..."
              className="field-input"
            />
          </Field>

          <div className="border-t border-[var(--beige)] pt-3">
            <button
              type="button"
              onClick={() => setShowExtra((prev) => !prev)}
              aria-expanded={showExtra}
              className="touch-expand min-h-[40px] w-full flex items-center justify-between gap-2 px-3 rounded-[var(--radius-control)] text-xs font-semibold text-[var(--ink)] bg-[var(--beige)] hover:bg-[var(--beige-pressed)] border-0 cursor-pointer transition-colors"
            >
              <span className="text-left truncate">
                Info tambahan (penerbit, tahun, ISBN)
              </span>
              {showExtra ? (
                <ChevronUp size={16} strokeWidth={2} className="shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown size={16} strokeWidth={2} className="shrink-0" aria-hidden="true" />
              )}
            </button>

            {showExtra ? (
              <div className="mt-3 form-stack">
                <Field id="book-publisher" label="Penerbit">
                  <input
                    id="book-publisher"
                    type="text"
                    value={publisher}
                    onChange={(e) => setPublisher(e.target.value)}
                    className="field-input"
                  />
                </Field>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field id="book-year" label="Tahun terbit">
                    <input
                      id="book-year"
                      type="number"
                      min={1000}
                      max={2100}
                      inputMode="numeric"
                      value={yearInput}
                      onChange={(e) => setYearInput(e.target.value)}
                      className="field-input"
                    />
                  </Field>
                  <Field id="book-isbn" label="ISBN">
                    <input
                      id="book-isbn"
                      type="text"
                      value={isbn}
                      onChange={(e) => setIsbn(e.target.value)}
                      className="field-input"
                    />
                  </Field>
                </div>
              </div>
            ) : null}
          </div>

          {errorMsg ? (
            <p role="alert" className="alert-banner-terracotta m-0 font-semibold">
              {errorMsg}
            </p>
          ) : null}

          <div className="sticky -bottom-4 bg-[var(--cream)] pt-3 pb-4 border-t border-[var(--beige)] flex items-center justify-end gap-2 mt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="btn-secondary"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving || coverProcessing}
              className="btn-primary"
            >
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingConfirm)}
        title="Konfirmasi Perubahan Status"
        message={pendingConfirm?.message ?? ''}
        confirmLabel="Ya, lanjutkan"
        cancelLabel="Batal"
        onConfirm={() => {
          const fill = pendingConfirm?.fillFullProgress ?? false;
          setPendingConfirm(null);
          void persistBook(fill);
        }}
        onCancel={() => setPendingConfirm(null)}
      />
    </>
  );
}
