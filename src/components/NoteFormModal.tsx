import { useEffect, useState, type FormEvent } from 'react';
import type { Book, BookNote, NoteType } from '../types';
import { DatabaseError, putNote } from '../db/indexedDB';
import { createId } from '../utils/bookHelpers';
import { Modal } from './Modal';

interface NoteFormModalProps {
  open: boolean;
  books?: readonly Book[];
  fixedBookId?: string;
  editingNote?: BookNote | null;
  onClose: () => void;
  onSaved: (note: BookNote) => void;
}

export function NoteFormModal({
  open,
  books = [],
  fixedBookId,
  editingNote,
  onClose,
  onSaved,
}: NoteFormModalProps) {
  const [bookId, setBookId] = useState(fixedBookId ?? '');
  const [type, setType] = useState<NoteType>('note');
  const [text, setText] = useState('');
  const [pageInput, setPageInput] = useState('');
  const [favorite, setFavorite] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingNote) {
      setBookId(editingNote.bookId);
      setType(editingNote.type);
      setText(editingNote.text);
      setPageInput(editingNote.page != null ? String(editingNote.page) : '');
      setFavorite(editingNote.favorite);
    } else {
      setBookId(fixedBookId ?? books[0]?.id ?? '');
      setType('note');
      setText('');
      setPageInput('');
      setFavorite(false);
    }
    setErrorMsg(null);
  }, [open, editingNote, fixedBookId, books]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);

    if (!bookId) {
      setErrorMsg('Pilih buku terlebih dahulu.');
      return;
    }

    const trimmed = text.trim();
    if (!trimmed) {
      setErrorMsg(
        type === 'quote' ? 'Teks kutipan wajib diisi.' : 'Teks catatan wajib diisi.'
      );
      return;
    }

    let parsedPage: number | null = null;
    if (pageInput.trim()) {
      const p = Number(pageInput.trim());
      if (!Number.isInteger(p) || p < 1 || p > 99999) {
        setErrorMsg('Nomor halaman harus berupa angka bulat minimal 1.');
        return;
      }
      parsedPage = p;
    }

    setSaving(true);
    try {
      const nowIso = new Date().toISOString();
      const record: BookNote = editingNote
        ? {
            ...editingNote,
            bookId,
            type,
            text: trimmed,
            page: parsedPage,
            favorite,
            updatedAt: nowIso,
          }
        : {
            id: createId(type),
            bookId,
            type,
            text: trimmed,
            page: parsedPage,
            favorite,
            createdAt: nowIso,
            updatedAt: nowIso,
          };

      await putNote(record);
      onSaved(record);
    } catch (err) {
      if (err instanceof DatabaseError) {
        setErrorMsg(err.userMessage);
      } else {
        setErrorMsg('Gagal menyimpan catatan.');
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      title={editingNote ? 'Ubah Catatan' : 'Tambah Catatan atau Kutipan'}
      onClose={onClose}
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {!fixedBookId ? (
          <div>
            <label
              htmlFor="note-book-select"
              className="block text-sm font-semibold text-[var(--ink-primary)] mb-1"
            >
              Buku
            </label>
            <select
              id="note-book-select"
              value={bookId}
              onChange={(e) => setBookId(e.target.value)}
              disabled={Boolean(editingNote)}
              className="field-input"
            >
              {books.length === 0 ? (
                <option value="">Belum ada buku</option>
              ) : null}
              {books.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div>
          <span className="block text-sm font-semibold text-[var(--ink-primary)] mb-1.5">
            Jenis
          </span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setType('note')}
              aria-pressed={type === 'note'}
              className={`min-h-[44px] rounded-[var(--radius-md)] border text-sm font-semibold cursor-pointer ${
                type === 'note'
                  ? 'bg-[var(--status-want)] border-[var(--ink-primary)] text-[var(--ink-primary)]'
                  : 'bg-[var(--surface-card)] border-[var(--border-strong)] text-[var(--ink-secondary)]'
              }`}
            >
              Catatan
            </button>
            <button
              type="button"
              onClick={() => setType('quote')}
              aria-pressed={type === 'quote'}
              className={`min-h-[44px] rounded-[var(--radius-md)] border text-sm font-semibold cursor-pointer ${
                type === 'quote'
                  ? 'bg-[var(--status-reading)] border-[var(--ink-primary)] text-[var(--ink-primary)]'
                  : 'bg-[var(--surface-card)] border-[var(--border-strong)] text-[var(--ink-secondary)]'
              }`}
            >
              Kutipan
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="note-text"
            className="block text-sm font-semibold text-[var(--ink-primary)] mb-1"
          >
            {type === 'quote' ? 'Isi kutipan *' : 'Isi catatan *'}
          </label>
          <textarea
            id="note-text"
            rows={4}
            required
            autoFocus
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (errorMsg) setErrorMsg(null);
            }}
            placeholder={
              type === 'quote'
                ? 'Tulis kalimat yang ingin disimpan...'
                : 'Tulis pemikiran atau ringkasan...'
            }
            className="field-input py-2.5"
          />
        </div>

        <div className="grid grid-cols-2 gap-3 items-end">
          <div>
            <label
              htmlFor="note-page"
              className="block text-sm font-semibold text-[var(--ink-primary)] mb-1"
            >
              Halaman (opsional)
            </label>
            <input
              id="note-page"
              type="number"
              min={1}
              max={99999}
              inputMode="numeric"
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value)}
              placeholder="Contoh: 42"
              className="field-input"
            />
          </div>

          <label className="min-h-[44px] flex items-center gap-2.5 px-3 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--surface-card)] cursor-pointer text-sm font-semibold">
            <input
              type="checkbox"
              checked={favorite}
              onChange={(e) => setFavorite(e.target.checked)}
              className="w-4 h-4 accent-[var(--ink-primary)]"
            />
            <span>Favorit</span>
          </label>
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
            {saving ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
