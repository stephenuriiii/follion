import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  ArrowLeft,
  Check,
  Copy,
  Edit3,
  Plus,
  Star,
  Trash2,
} from 'lucide-react';
import type { Book, BookNote, BookStatus, NoteType, ProgressLog } from '../types';
import {
  DatabaseError,
  deleteBookAtomic,
  deleteNote,
  getBookById,
  getNotesByBook,
  getProgressLogsByBook,
  putBook,
  putNote,
  saveBookAndLogsAtomic,
} from '../db/indexedDB';
import {
  applyManualStatusChange,
  checkManualStatusChange,
  recalculateBookAfterLogMutation,
  STATUS_LABELS,
} from '../utils/bookHelpers';
import { formatDateId, today } from '../utils/dateHelpers';
import { navigate } from '../utils/router';
import { BookFormModal } from './BookFormModal';
import { ConfirmDialog } from './ConfirmDialog';
import { CoverImage } from './CoverImage';
import { NoteFormModal } from './NoteFormModal';
import { ProgressLogModal } from './ProgressLogModal';
import { StatusBadge } from './StatusBadge';

interface BookDetailScreenProps {
  bookId: string;
}

type DetailTab = 'history' | 'notes';
type NoteFilter = 'all' | NoteType;

const STATUS_ORDER: readonly BookStatus[] = ['want', 'reading', 'paused', 'read'];

export function BookDetailScreen({ bookId }: BookDetailScreenProps) {
  const containerRef = useRef<HTMLElement | null>(null);
  const [book, setBook] = useState<Book | null>(null);
  const [logs, setLogs] = useState<ProgressLog[]>([]);
  const [notes, setNotes] = useState<BookNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<DetailTab>('history');
  const [noteFilter, setNoteFilter] = useState<NoteFilter>('all');
  const [coverVersion, setCoverVersion] = useState(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [editBookOpen, setEditBookOpen] = useState(false);
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [editingLog, setEditingLog] = useState<ProgressLog | null>(null);
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<BookNote | null>(null);

  const [deleteBookConfirmOpen, setDeleteBookConfirmOpen] = useState(false);
  const [deletingBook, setDeletingBook] = useState(false);

  const [deletingLogTarget, setDeletingLogTarget] = useState<ProgressLog | null>(
    null
  );
  const [deletingNoteTarget, setDeletingNoteTarget] = useState<BookNote | null>(
    null
  );

  const [statusConfirm, setStatusConfirm] = useState<{
    nextStatus: BookStatus;
    message: string;
    fillFullProgress: boolean;
  } | null>(null);

  const [markReadOffer, setMarkReadOffer] = useState<{
    book: Book;
    finishedAt: string;
  } | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [foundBook, foundLogs, foundNotes] = await Promise.all([
        getBookById(bookId),
        getProgressLogsByBook(bookId),
        getNotesByBook(bookId),
      ]);
      setBook(foundBook ?? null);
      setLogs(foundLogs);
      setNotes(foundNotes);
    } catch (err) {
      if (err instanceof DatabaseError) {
        setErrorMsg(err.userMessage);
      } else {
        setErrorMsg('Gagal memuat detail buku.');
      }
    } finally {
      setLoading(false);
    }
  }, [bookId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || loading) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const tween = gsap.fromTo(
      el,
      { opacity: 0, y: 6 },
      { opacity: 1, y: 0, duration: 0.2, ease: 'power2.out' }
    );
    return () => {
      tween.kill();
    };
  }, [loading, bookId]);

  const groupedLogs = useMemo(() => {
    const sortedDesc = [...logs].sort((a, b) => {
      const byDate = b.date.localeCompare(a.date);
      if (byDate !== 0) return byDate;
      return b.createdAt.localeCompare(a.createdAt);
    });

    const groups: Array<{
      date: string;
      totalPagesRead: number;
      items: ProgressLog[];
    }> = [];

    for (const item of sortedDesc) {
      const last = groups[groups.length - 1];
      if (last && last.date === item.date) {
        last.items.push(item);
        last.totalPagesRead += item.pagesRead;
      } else {
        groups.push({
          date: item.date,
          totalPagesRead: item.pagesRead,
          items: [item],
        });
      }
    }
    return groups;
  }, [logs]);

  const filteredNotes = useMemo(() => {
    const sorted = [...notes].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (noteFilter === 'all') return sorted;
    return sorted.filter((n) => n.type === noteFilter);
  }, [notes, noteFilter]);

  async function applyStatusChange(
    targetBook: Book,
    nextStatus: BookStatus,
    fillFullProgress: boolean
  ) {
    try {
      const updated = applyManualStatusChange(targetBook, nextStatus, {
        fillFullProgress,
      });
      await putBook(updated);
      setBook(updated);
    } catch (err) {
      setErrorMsg(
        err instanceof DatabaseError
          ? err.userMessage
          : 'Gagal memperbarui status buku.'
      );
    }
  }

  function handleSelectStatus(nextStatus: BookStatus) {
    if (!book || nextStatus === book.status) return;
    const check = checkManualStatusChange(book, nextStatus);
    if (check.requiresConfirmation && check.confirmMessage) {
      setStatusConfirm({
        nextStatus,
        message: check.confirmMessage,
        fillFullProgress: check.confirmReason === 'fill_full_progress',
      });
      return;
    }
    void applyStatusChange(book, nextStatus, false);
  }

  async function handleConfirmDeleteBook() {
    if (!book) return;
    setDeletingBook(true);
    try {
      await deleteBookAtomic(book.id);
      navigate('/');
    } catch (err) {
      setErrorMsg(
        err instanceof DatabaseError
          ? err.userMessage
          : 'Gagal menghapus buku.'
      );
      setDeletingBook(false);
      setDeleteBookConfirmOpen(false);
    }
  }

  async function handleConfirmDeleteLog() {
    if (!book || !deletingLogTarget) return;
    const remaining = logs.filter((l) => l.id !== deletingLogTarget.id);
    try {
      const outcome = recalculateBookAfterLogMutation(book, remaining);
      await saveBookAndLogsAtomic(outcome.book, outcome.logs);
      setBook(outcome.book);
      setLogs(outcome.logs);
      setDeletingLogTarget(null);
      if (outcome.suggestMarkRead) {
        setMarkReadOffer({
          book: outcome.book,
          finishedAt: outcome.suggestedFinishedAt ?? today(),
        });
      }
    } catch (err) {
      setErrorMsg(
        err instanceof DatabaseError ? err.userMessage : 'Gagal menghapus log.'
      );
      setDeletingLogTarget(null);
    }
  }

  async function handleConfirmDeleteNote() {
    if (!deletingNoteTarget) return;
    try {
      await deleteNote(deletingNoteTarget.id);
      setNotes((prev) => prev.filter((n) => n.id !== deletingNoteTarget.id));
      setDeletingNoteTarget(null);
    } catch (err) {
      setErrorMsg(
        err instanceof DatabaseError
          ? err.userMessage
          : 'Gagal menghapus catatan.'
      );
      setDeletingNoteTarget(null);
    }
  }

  async function handleToggleFavorite(noteItem: BookNote) {
    const updated: BookNote = {
      ...noteItem,
      favorite: !noteItem.favorite,
      updatedAt: new Date().toISOString(),
    };
    try {
      await putNote(updated);
      setNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
    } catch (err) {
      setErrorMsg(
        err instanceof DatabaseError
          ? err.userMessage
          : 'Gagal memperbarui status favorit.'
      );
    }
  }

  async function handleCopyText(noteItem: BookNote) {
    try {
      await navigator.clipboard.writeText(noteItem.text);
      setCopiedId(noteItem.id);
      window.setTimeout(() => {
        setCopiedId((curr) => (curr === noteItem.id ? null : curr));
      }, 1800);
    } catch {
      setErrorMsg('Clipboard tidak tersedia pada peramban ini.');
    }
  }

  if (loading) {
    return (
      <section className="py-6 text-sm text-[var(--ink-secondary)]">
        Memuat detail buku...
      </section>
    );
  }

  if (!book) {
    return (
      <section className="space-y-4">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="btn-secondary"
        >
          <ArrowLeft size={18} aria-hidden="true" />
          <span>Kembali ke Daftar Buku</span>
        </button>
        <div className="surface-card p-6">
          <p className="text-sm text-[var(--ink-secondary)] m-0">
            Buku tidak ditemukan atau sudah dihapus.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section ref={containerRef} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="btn-secondary"
        >
          <ArrowLeft size={18} aria-hidden="true" />
          <span>Kembali</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setEditBookOpen(true)}
            className="btn-secondary"
          >
            <Edit3 size={16} aria-hidden="true" />
            <span>Ubah</span>
          </button>
          <button
            type="button"
            onClick={() => setDeleteBookConfirmOpen(true)}
            className="btn-danger"
          >
            <Trash2 size={16} aria-hidden="true" />
            <span>Hapus</span>
          </button>
        </div>
      </div>

      {errorMsg ? (
        <p
          role="alert"
          className="text-sm px-4 py-3 rounded-[var(--radius-md)] bg-[var(--danger-bg)] text-[var(--danger-ink)] border border-[var(--danger-border)] m-0"
        >
          {errorMsg}
        </p>
      ) : null}

      <div className="surface-card p-5 space-y-5">
        <div className="flex flex-col sm:flex-row gap-5">
          <CoverImage
            bookId={book.id}
            title={book.title}
            refreshKey={coverVersion}
            size="lg"
            className="w-32 sm:w-36 aspect-[2/3] shrink-0 mx-auto sm:mx-0"
          />

          <div className="min-w-0 flex-1 space-y-3">
            <div>
              <div className="mb-2">
                <StatusBadge status={book.status} />
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)] m-0 leading-snug">
                {book.title}
              </h1>
              <p className="text-sm text-[var(--ink-secondary)] m-0 mt-1">
                {book.author || 'Penulis tidak diketahui'}
              </p>
            </div>

            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2 text-xs m-0 pt-1">
              {book.genre ? (
                <div>
                  <dt className="text-[var(--ink-muted)] font-semibold">Genre</dt>
                  <dd className="text-[var(--ink-primary)] m-0">{book.genre}</dd>
                </div>
              ) : null}
              {book.totalPages ? (
                <div>
                  <dt className="text-[var(--ink-muted)] font-semibold">Halaman</dt>
                  <dd className="text-[var(--ink-primary)] m-0">
                    {book.totalPages} halaman
                  </dd>
                </div>
              ) : null}
              {book.startedAt ? (
                <div>
                  <dt className="text-[var(--ink-muted)] font-semibold">Mulai</dt>
                  <dd className="text-[var(--ink-primary)] m-0">
                    {formatDateId(book.startedAt)}
                  </dd>
                </div>
              ) : null}
              {book.finishedAt ? (
                <div>
                  <dt className="text-[var(--ink-muted)] font-semibold">Selesai</dt>
                  <dd className="text-[var(--ink-primary)] m-0">
                    {formatDateId(book.finishedAt)}
                  </dd>
                </div>
              ) : null}
              {book.status === 'read' && book.rating ? (
                <div>
                  <dt className="text-[var(--ink-muted)] font-semibold">Rating</dt>
                  <dd className="text-[var(--ink-primary)] font-semibold m-0">
                    {book.rating} / 5
                  </dd>
                </div>
              ) : null}
              {book.publisher ? (
                <div>
                  <dt className="text-[var(--ink-muted)] font-semibold">Penerbit</dt>
                  <dd className="text-[var(--ink-primary)] m-0">{book.publisher}</dd>
                </div>
              ) : null}
              {book.year ? (
                <div>
                  <dt className="text-[var(--ink-muted)] font-semibold">Tahun</dt>
                  <dd className="text-[var(--ink-primary)] m-0">{book.year}</dd>
                </div>
              ) : null}
              {book.isbn ? (
                <div>
                  <dt className="text-[var(--ink-muted)] font-semibold">ISBN</dt>
                  <dd className="text-[var(--ink-primary)] m-0">{book.isbn}</dd>
                </div>
              ) : null}
            </dl>

            {book.synopsis ? (
              <p className="text-sm text-[var(--ink-secondary)] m-0 pt-1 whitespace-pre-line leading-relaxed">
                {book.synopsis}
              </p>
            ) : null}
          </div>
        </div>

        <div className="border-t border-[var(--border-subtle)] pt-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1 flex-1 min-w-[200px]">
              <div className="flex items-center justify-between text-sm font-semibold text-[var(--ink-primary)]">
                <span>
                  {book.totalPages
                    ? `Halaman ${book.currentPage} dari ${book.totalPages}`
                    : 'Progres bacaan'}
                </span>
                <span>{book.percent}%</span>
              </div>
              <div className="w-full h-2.5 rounded-[var(--radius-full)] bg-[var(--surface-subtle)] border border-[var(--border-subtle)] overflow-hidden">
                <div
                  className="h-full bg-[var(--ink-primary)]"
                  style={{ width: `${book.percent}%` }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setEditingLog(null);
                setLogModalOpen(true);
              }}
              className="btn-primary"
            >
              <Plus size={18} aria-hidden="true" />
              <span>Catat Progres</span>
            </button>
          </div>

          <div>
            <span className="block text-xs font-semibold text-[var(--ink-muted)] mb-2">
              Ubah status buku
            </span>
            <div
              role="group"
              aria-label="Pilih status buku"
              className="grid grid-cols-2 sm:grid-cols-4 gap-2"
            >
              {STATUS_ORDER.map((s) => {
                const active = book.status === s;
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => handleSelectStatus(s)}
                    aria-pressed={active}
                    className={`min-h-[44px] px-3 rounded-[var(--radius-md)] border text-sm font-semibold cursor-pointer transition-colors ${
                      active
                        ? 'bg-[var(--status-reading)] border-[var(--ink-primary)] text-[var(--ink-primary)]'
                        : 'bg-[var(--surface-card)] border-[var(--border-strong)] text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]'
                    }`}
                  >
                    {STATUS_LABELS[s]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <div
          role="tablist"
          aria-label="Detail bacaan"
          className="flex gap-2 border-b border-[var(--border-subtle)] pb-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'history'}
            onClick={() => setActiveTab('history')}
            className={`min-h-[44px] px-4 rounded-[var(--radius-md)] border text-sm font-semibold cursor-pointer ${
              activeTab === 'history'
                ? 'bg-[var(--status-reading)] border-[var(--ink-primary)] text-[var(--ink-primary)]'
                : 'bg-[var(--surface-card)] border-[var(--border-subtle)] text-[var(--ink-secondary)]'
            }`}
          >
            Riwayat ({logs.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'notes'}
            onClick={() => setActiveTab('notes')}
            className={`min-h-[44px] px-4 rounded-[var(--radius-md)] border text-sm font-semibold cursor-pointer ${
              activeTab === 'notes'
                ? 'bg-[var(--status-reading)] border-[var(--ink-primary)] text-[var(--ink-primary)]'
                : 'bg-[var(--surface-card)] border-[var(--border-subtle)] text-[var(--ink-secondary)]'
            }`}
          >
            Catatan ({notes.length})
          </button>
        </div>

        {activeTab === 'history' ? (
          <div role="tabpanel" className="space-y-4">
            {groupedLogs.length === 0 ? (
              <div className="surface-card p-6 text-center space-y-3">
                <p className="text-sm text-[var(--ink-secondary)] m-0">
                  Belum ada riwayat progres untuk buku ini.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEditingLog(null);
                    setLogModalOpen(true);
                  }}
                  className="btn-primary"
                >
                  <Plus size={18} aria-hidden="true" />
                  <span>Catat Progres Pertama</span>
                </button>
              </div>
            ) : (
              groupedLogs.map((group) => (
                <div key={group.date} className="surface-card p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2">
                    <h2 className="text-sm font-bold text-[var(--ink-primary)] m-0">
                      {formatDateId(group.date, 'long')}
                    </h2>
                    {group.totalPagesRead > 0 ? (
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--status-want)] text-[var(--ink-primary)] border border-[var(--border-strong)]">
                        +{group.totalPagesRead} halaman
                      </span>
                    ) : null}
                  </div>

                  <ul className="list-none m-0 p-0 divide-y divide-[var(--border-subtle)]">
                    {group.items.map((item) => (
                      <li
                        key={item.id}
                        className="py-2.5 first:pt-0 last:pb-0 flex flex-wrap items-start justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
                            <span>
                              {item.page !== null
                                ? `Halaman ${item.page} (${item.percent}%)`
                                : `${item.percent}%`}
                            </span>
                            {item.pagesRead > 0 ? (
                              <span className="text-xs font-normal text-[var(--ink-secondary)]">
                                (+{item.pagesRead} hal.)
                              </span>
                            ) : null}
                            {item.isCorrection ? (
                              <span className="text-xs font-semibold px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--warning-bg)] text-[var(--warning-ink)] border border-[var(--border-strong)]">
                                Koreksi
                              </span>
                            ) : null}
                          </div>
                          {item.note ? (
                            <p className="text-sm text-[var(--ink-secondary)] m-0">
                              {item.note}
                            </p>
                          ) : null}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingLog(item);
                              setLogModalOpen(true);
                            }}
                            aria-label={`Ubah log ${formatDateId(item.date)}`}
                            className="touch-target inline-flex items-center justify-center px-2.5 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--surface-card)] text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] cursor-pointer text-xs font-semibold"
                          >
                            Ubah
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingLogTarget(item)}
                            aria-label={`Hapus log ${formatDateId(item.date)}`}
                            className="touch-target inline-flex items-center justify-center px-2.5 rounded-[var(--radius-md)] border border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-ink)] cursor-pointer text-xs font-semibold"
                          >
                            Hapus
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            )}
          </div>
        ) : (
          <div role="tabpanel" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {(
                  [
                    { key: 'all', label: 'Semua' },
                    { key: 'note', label: 'Catatan' },
                    { key: 'quote', label: 'Kutipan' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setNoteFilter(f.key)}
                    aria-pressed={noteFilter === f.key}
                    className={`min-h-[44px] px-3.5 rounded-[var(--radius-full)] border text-sm font-semibold cursor-pointer ${
                      noteFilter === f.key
                        ? 'bg-[var(--status-want)] border-[var(--ink-primary)] text-[var(--ink-primary)]'
                        : 'bg-[var(--surface-card)] border-[var(--border-strong)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  setEditingNote(null);
                  setNoteModalOpen(true);
                }}
                className="btn-primary"
              >
                <Plus size={18} aria-hidden="true" />
                <span>Tambah Catatan</span>
              </button>
            </div>

            {filteredNotes.length === 0 ? (
              <div className="surface-card p-6 text-center">
                <p className="text-sm text-[var(--ink-secondary)] m-0">
                  Belum ada catatan atau kutipan untuk filter ini.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredNotes.map((item) => (
                  <article key={item.id} className="surface-card p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-xs font-semibold px-2.5 py-0.5 rounded-[var(--radius-sm)] border border-[var(--border-strong)] ${
                            item.type === 'quote'
                              ? 'bg-[var(--status-reading)]'
                              : 'bg-[var(--status-want)]'
                          }`}
                        >
                          {item.type === 'quote' ? 'Kutipan' : 'Catatan'}
                        </span>
                        {item.page != null ? (
                          <span className="text-xs font-semibold text-[var(--ink-secondary)]">
                            hal. {item.page}
                          </span>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleToggleFavorite(item)}
                          aria-pressed={item.favorite}
                          aria-label={
                            item.favorite ? 'Hapus dari favorit' : 'Tandai favorit'
                          }
                          className={`touch-target inline-flex items-center justify-center rounded-[var(--radius-md)] border cursor-pointer ${
                            item.favorite
                              ? 'bg-[var(--status-paused)] border-[var(--ink-primary)] text-[var(--ink-primary)]'
                              : 'bg-[var(--surface-card)] border-[var(--border-subtle)] text-[var(--ink-secondary)]'
                          }`}
                        >
                          <Star
                            size={16}
                            fill={item.favorite ? 'currentColor' : 'none'}
                            aria-hidden="true"
                          />
                        </button>

                        {item.type === 'quote' ? (
                          <button
                            type="button"
                            onClick={() => void handleCopyText(item)}
                            aria-label="Salin kutipan"
                            className="touch-target inline-flex items-center gap-1 px-2.5 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--surface-card)] text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] cursor-pointer text-xs font-semibold"
                          >
                            {copiedId === item.id ? (
                              <>
                                <Check size={14} aria-hidden="true" />
                                <span>Tersalin</span>
                              </>
                            ) : (
                              <>
                                <Copy size={14} aria-hidden="true" />
                                <span>Salin</span>
                              </>
                            )}
                          </button>
                        ) : null}

                        <button
                          type="button"
                          onClick={() => {
                            setEditingNote(item);
                            setNoteModalOpen(true);
                          }}
                          className="touch-target inline-flex items-center justify-center px-2.5 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--surface-card)] text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] cursor-pointer text-xs font-semibold"
                        >
                          Ubah
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeletingNoteTarget(item)}
                          className="touch-target inline-flex items-center justify-center px-2.5 rounded-[var(--radius-md)] border border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-ink)] cursor-pointer text-xs font-semibold"
                        >
                          Hapus
                        </button>
                      </div>
                    </div>

                    <p
                      className={`text-sm text-[var(--ink-primary)] m-0 whitespace-pre-line leading-relaxed ${
                        item.type === 'quote'
                          ? 'border-l-2 border-[var(--ink-primary)] pl-3 italic'
                          : ''
                      }`}
                    >
                      {item.text}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <BookFormModal
        open={editBookOpen}
        book={book}
        onClose={() => setEditBookOpen(false)}
        onSaved={(saved) => {
          setEditBookOpen(false);
          setBook(saved);
          setCoverVersion((v) => v + 1);
          void getProgressLogsByBook(saved.id).then(setLogs);
        }}
      />

      <ProgressLogModal
        open={logModalOpen}
        book={book}
        existingLogs={logs}
        editingLog={editingLog}
        onClose={() => {
          setLogModalOpen(false);
          setEditingLog(null);
        }}
        onSaved={(outcome) => {
          setLogModalOpen(false);
          setEditingLog(null);
          setBook(outcome.book);
          setLogs(outcome.logs);
          if (outcome.suggestMarkRead) {
            setMarkReadOffer({
              book: outcome.book,
              finishedAt: outcome.suggestedFinishedAt ?? today(),
            });
          }
        }}
      />

      <NoteFormModal
        open={noteModalOpen}
        fixedBookId={book.id}
        editingNote={editingNote}
        onClose={() => {
          setNoteModalOpen(false);
          setEditingNote(null);
        }}
        onSaved={(savedNote) => {
          setNoteModalOpen(false);
          setEditingNote(null);
          setNotes((prev) => {
            const exists = prev.some((n) => n.id === savedNote.id);
            return exists
              ? prev.map((n) => (n.id === savedNote.id ? savedNote : n))
              : [savedNote, ...prev];
          });
        }}
      />

      <ConfirmDialog
        open={deleteBookConfirmOpen}
        title="Hapus Buku"
        message={`Hapus "${book.title}" beserta sampul, riwayat progres, dan semua catatannya? Tindakan ini tidak dapat dibatalkan.`}
        confirmLabel="Hapus Buku"
        destructive
        busy={deletingBook}
        onConfirm={() => void handleConfirmDeleteBook()}
        onCancel={() => setDeleteBookConfirmOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(deletingLogTarget)}
        title="Hapus Log Progres"
        message="Hapus entri progres ini? Progres buku akan dihitung ulang dari log yang tersisa."
        confirmLabel="Hapus Log"
        destructive
        onConfirm={() => void handleConfirmDeleteLog()}
        onCancel={() => setDeletingLogTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(deletingNoteTarget)}
        title="Hapus Catatan"
        message="Hapus catatan ini dari buku?"
        confirmLabel="Hapus"
        destructive
        onConfirm={() => void handleConfirmDeleteNote()}
        onCancel={() => setDeletingNoteTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(statusConfirm)}
        title="Konfirmasi Status"
        message={statusConfirm?.message ?? ''}
        confirmLabel="Ya, ubah status"
        onConfirm={() => {
          if (!statusConfirm) return;
          const { nextStatus, fillFullProgress } = statusConfirm;
          setStatusConfirm(null);
          void applyStatusChange(book, nextStatus, fillFullProgress);
        }}
        onCancel={() => setStatusConfirm(null)}
      />

      <ConfirmDialog
        open={Boolean(markReadOffer)}
        title="Selesaikan Buku"
        message="Progres bacaan telah mencapai 100%. Tandai buku ini sebagai Read dan isi tanggal selesai?"
        confirmLabel="Tandai Read"
        cancelLabel="Belum"
        onConfirm={() => {
          if (!markReadOffer) return;
          const { book: targetBook, finishedAt } = markReadOffer;
          setMarkReadOffer(null);
          const updated = applyManualStatusChange(targetBook, 'read', {
            fillFullProgress: true,
            date: finishedAt,
          });
          void putBook(updated).then(() => setBook(updated));
        }}
        onCancel={() => setMarkReadOffer(null)}
      />
    </section>
  );
}
