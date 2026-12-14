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
import { goBackOrFallback, navigate } from '../utils/router';
import { BookFormModal } from './BookFormModal';
import { ConfirmDialog } from './ConfirmDialog';
import { CoverImage } from './CoverImage';
import { NoteFormModal } from './NoteFormModal';
import { ProgressLogModal } from './ProgressLogModal';
import { StatusBadge } from './StatusBadge';

interface BookDetailScreenProps {
  bookId: string;
  initialTab?: 'history' | 'notes';
}

type DetailTab = 'history' | 'notes';
type NoteFilter = 'all' | NoteType;

const STATUS_ORDER: readonly BookStatus[] = ['want', 'reading', 'paused', 'read'];

export function BookDetailScreen({ bookId, initialTab }: BookDetailScreenProps) {
  const containerRef = useRef<HTMLElement | null>(null);
  const [book, setBook] = useState<Book | null>(null);
  const [logs, setLogs] = useState<ProgressLog[]>([]);
  const [notes, setNotes] = useState<BookNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<DetailTab>(initialTab ?? 'history');

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab, bookId]);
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
      navigate('/books');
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
      <section className="py-6 text-sm text-[var(--ink-70)]">
        Memuat detail buku...
      </section>
    );
  }

  if (!book) {
    return (
      <section className="space-y-4">
        <button
          type="button"
          onClick={() => goBackOrFallback('/books')}
          className="btn-secondary"
        >
          <ArrowLeft size={20} strokeWidth={2} aria-hidden="true" />
          <span>Kembali ke Daftar Buku</span>
        </button>
        <div className="surface-card p-6">
          <p className="text-sm text-[var(--ink-70)] m-0">
            Buku tidak ditemukan atau sudah dihapus.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section ref={containerRef} className="space-y-8 lg:space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => goBackOrFallback('/books')}
          className="btn-secondary"
        >
          <ArrowLeft size={20} strokeWidth={2} aria-hidden="true" />
          <span>Kembali</span>
        </button>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setEditBookOpen(true)}
            className="btn-secondary"
          >
            <Edit3 size={20} strokeWidth={2} aria-hidden="true" />
            <span>Ubah</span>
          </button>
          <button
            type="button"
            onClick={() => setDeleteBookConfirmOpen(true)}
            className="btn-danger"
          >
            <Trash2 size={20} strokeWidth={2} aria-hidden="true" />
            <span>Hapus</span>
          </button>
        </div>
      </div>

      {errorMsg ? (
        <p role="alert" className="alert-banner-terracotta m-0 font-semibold">
          {errorMsg}
        </p>
      ) : null}

      <div className="surface-card p-5 sm:p-6 space-y-6">
        <div className="flex flex-col sm:flex-row gap-5 sm:gap-6">
          <CoverImage
            bookId={book.id}
            title={book.title}
            refreshKey={coverVersion}
            size="lg"
            className="w-32 sm:w-36 aspect-[2/3] shrink-0 mx-auto sm:mx-0"
          />

          <div className="min-w-0 flex-1 space-y-4">
            <div>
              <div className="mb-2">
                <StatusBadge status={book.status} />
              </div>
              <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-[var(--ink)] m-0 leading-snug">
                {book.title}
              </h1>
              <p className="text-sm text-[var(--ink-70)] m-0 mt-1">
                {book.author || 'Penulis tidak diketahui'}
              </p>
            </div>

            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3 text-xs m-0 pt-1">
              {book.genre ? (
                <div>
                  <dt className="text-[var(--ink-70)] font-semibold">Genre</dt>
                  <dd className="text-[var(--ink)] m-0 mt-0.5">{book.genre}</dd>
                </div>
              ) : null}
              {book.totalPages ? (
                <div>
                  <dt className="text-[var(--ink-70)] font-semibold">Halaman</dt>
                  <dd className="text-[var(--ink)] m-0 mt-0.5 tabular-nums">
                    {book.totalPages} halaman
                  </dd>
                </div>
              ) : null}
              {book.startedAt ? (
                <div>
                  <dt className="text-[var(--ink-70)] font-semibold">Mulai</dt>
                  <dd className="text-[var(--ink)] m-0 mt-0.5">
                    {formatDateId(book.startedAt)}
                  </dd>
                </div>
              ) : null}
              {book.finishedAt ? (
                <div>
                  <dt className="text-[var(--ink-70)] font-semibold">Selesai</dt>
                  <dd className="text-[var(--ink)] m-0 mt-0.5">
                    {formatDateId(book.finishedAt)}
                  </dd>
                </div>
              ) : null}
              {book.status === 'read' && book.rating ? (
                <div>
                  <dt className="text-[var(--ink-70)] font-semibold">Rating</dt>
                  <dd className="text-[var(--ink)] font-semibold m-0 mt-0.5 tabular-nums">
                    {book.rating} dari 5
                  </dd>
                </div>
              ) : null}
              {book.publisher ? (
                <div>
                  <dt className="text-[var(--ink-70)] font-semibold">Penerbit</dt>
                  <dd className="text-[var(--ink)] m-0 mt-0.5">{book.publisher}</dd>
                </div>
              ) : null}
              {book.year ? (
                <div>
                  <dt className="text-[var(--ink-70)] font-semibold">Tahun</dt>
                  <dd className="text-[var(--ink)] m-0 mt-0.5 tabular-nums">{book.year}</dd>
                </div>
              ) : null}
              {book.isbn ? (
                <div>
                  <dt className="text-[var(--ink-70)] font-semibold">ISBN</dt>
                  <dd className="text-[var(--ink)] m-0 mt-0.5">{book.isbn}</dd>
                </div>
              ) : null}
            </dl>

            {book.synopsis ? (
              <p className="text-sm text-[var(--ink-70)] m-0 pt-1 whitespace-pre-line leading-relaxed">
                {book.synopsis}
              </p>
            ) : null}
          </div>
        </div>

        <div className="border-t border-[var(--beige)] pt-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-2 flex-1 min-w-[200px]">
              <div className="flex items-center justify-between text-sm font-semibold text-[var(--ink)] tabular-nums">
                <span>
                  {book.totalPages
                    ? `Halaman ${book.currentPage} dari ${book.totalPages}`
                    : 'Progres bacaan'}
                </span>
                <span>{book.percent}%</span>
              </div>
              <div className="w-full h-2.5 rounded-[var(--radius-full)] bg-[var(--beige)] overflow-hidden">
                <div
                  className="h-full bg-[var(--ink)]"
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
              <Plus size={20} strokeWidth={2} aria-hidden="true" />
              <span>Catat Progres</span>
            </button>
          </div>

          <div>
            <span className="block text-xs font-semibold text-[var(--ink-70)] mb-2">
              Ubah status buku
            </span>
            <div
              role="group"
              aria-label="Pilih status buku"
              className="grid grid-cols-2 sm:grid-cols-4 gap-3"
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
                        ? 'bg-[var(--ink)] border-[var(--ink)] text-[var(--cream)]'
                        : 'bg-[var(--beige)] border-transparent text-[var(--ink)] hover:bg-[var(--beige-pressed)]'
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
          className="flex gap-3 border-b border-[var(--beige)] pb-3"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'history'}
            onClick={() => setActiveTab('history')}
            className={`min-h-[44px] px-5 rounded-[var(--radius-md)] border text-sm font-semibold cursor-pointer tabular-nums transition-colors ${
              activeTab === 'history'
                ? 'bg-[var(--ink)] border-[var(--ink)] text-[var(--cream)]'
                : 'bg-[var(--beige)] border-transparent text-[var(--ink)] hover:bg-[var(--beige-pressed)]'
            }`}
          >
            Riwayat ({logs.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'notes'}
            onClick={() => setActiveTab('notes')}
            className={`min-h-[44px] px-5 rounded-[var(--radius-md)] border text-sm font-semibold cursor-pointer tabular-nums transition-colors ${
              activeTab === 'notes'
                ? 'bg-[var(--ink)] border-[var(--ink)] text-[var(--cream)]'
                : 'bg-[var(--beige)] border-transparent text-[var(--ink)] hover:bg-[var(--beige-pressed)]'
            }`}
          >
            Catatan ({notes.length})
          </button>
        </div>

        {activeTab === 'history' ? (
          <div role="tabpanel" className="space-y-4">
            {groupedLogs.length === 0 ? (
              <div className="surface-card p-6 text-center space-y-4">
                <p className="text-sm text-[var(--ink-70)] m-0">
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
                  <Plus size={20} strokeWidth={2} aria-hidden="true" />
                  <span>Catat Progres Pertama</span>
                </button>
              </div>
            ) : (
              groupedLogs.map((group) => (
                <div key={group.date} className="surface-card p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--beige)] pb-3">
                    <h2 className="text-sm font-bold text-[var(--ink)] m-0">
                      {formatDateId(group.date, 'long')}
                    </h2>
                    {group.totalPagesRead > 0 ? (
                      <span className="text-xs font-semibold px-2.5 py-0.5 rounded-[var(--radius-sm)] bg-[var(--beige)] text-[var(--ink)] tabular-nums">
                        +{group.totalPagesRead} halaman
                      </span>
                    ) : null}
                  </div>

                  <ul className="list-none m-0 p-0 divide-y divide-[var(--beige)]">
                    {group.items.map((item) => (
                      <li
                        key={item.id}
                        className="py-3 first:pt-0 last:pb-0 flex flex-wrap items-start justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[var(--ink)] tabular-nums">
                            <span>
                              {item.page !== null
                                ? `Halaman ${item.page} (${item.percent}%)`
                                : `${item.percent}%`}
                            </span>
                            {item.pagesRead > 0 ? (
                              <span className="text-xs font-normal text-[var(--ink-70)]">
                                (+{item.pagesRead} hal.)
                              </span>
                            ) : null}
                            {item.isCorrection ? (
                              <span className="text-xs font-semibold px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--terracotta)] text-[var(--ink)] border border-[var(--ink)]">
                                Koreksi
                              </span>
                            ) : null}
                          </div>
                          {item.note ? (
                            <p className="text-sm text-[var(--ink-70)] m-0">
                              {item.note}
                            </p>
                          ) : null}
                        </div>

                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingLog(item);
                              setLogModalOpen(true);
                            }}
                            aria-label={`Ubah log ${formatDateId(item.date)}`}
                            className="touch-target inline-flex items-center justify-center px-3 rounded-[var(--radius-md)] bg-[var(--beige)] text-[var(--ink)] hover:bg-[var(--beige-pressed)] border-0 cursor-pointer text-xs font-semibold"
                          >
                            Ubah
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingLogTarget(item)}
                            aria-label={`Hapus log ${formatDateId(item.date)}`}
                            className="touch-target inline-flex items-center justify-center px-3 rounded-[var(--radius-md)] border border-[var(--ink)] bg-[var(--terracotta)] text-[var(--ink)] cursor-pointer text-xs font-semibold"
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
              <div className="flex flex-wrap items-center gap-2 py-1">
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
                    className="chip-btn"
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
                <Plus size={20} strokeWidth={2} aria-hidden="true" />
                <span>Tambah Catatan</span>
              </button>
            </div>

            {filteredNotes.length === 0 ? (
              <div className="surface-card p-6 text-center">
                <p className="text-sm text-[var(--ink-70)] m-0">
                  Belum ada catatan atau kutipan untuk filter ini.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredNotes.map((item) => (
                  <article key={item.id} className="surface-card p-4 sm:p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-xs font-semibold px-2.5 py-0.5 rounded-[var(--radius-sm)] text-[var(--ink)] ${
                            item.type === 'quote'
                              ? 'bg-[var(--terracotta)]'
                              : 'bg-[var(--beige)]'
                          }`}
                        >
                          {item.type === 'quote' ? 'Kutipan' : 'Catatan'}
                        </span>
                        {item.page != null ? (
                          <span className="text-xs font-semibold text-[var(--ink-70)] tabular-nums">
                            hal. {item.page}
                          </span>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => void handleToggleFavorite(item)}
                          aria-pressed={item.favorite}
                          aria-label={
                            item.favorite ? 'Hapus dari favorit' : 'Tandai favorit'
                          }
                          className={`touch-target inline-flex items-center justify-center rounded-[var(--radius-md)] border cursor-pointer ${
                            item.favorite
                              ? 'bg-[var(--terracotta)] border-[var(--ink)] text-[var(--ink)]'
                              : 'bg-[var(--cream)] border-[var(--beige)] text-[var(--ink-70)] hover:bg-[var(--beige)]'
                          }`}
                        >
                          <Star
                            size={16}
                            strokeWidth={2}
                            fill={item.favorite ? 'currentColor' : 'none'}
                            aria-hidden="true"
                          />
                        </button>

                        {item.type === 'quote' ? (
                          <button
                            type="button"
                            onClick={() => void handleCopyText(item)}
                            aria-label="Salin kutipan"
                            className="touch-target inline-flex items-center gap-2 px-3 rounded-[var(--radius-md)] bg-[var(--beige)] text-[var(--ink)] hover:bg-[var(--beige-pressed)] border-0 cursor-pointer text-xs font-semibold"
                          >
                            {copiedId === item.id ? (
                              <>
                                <Check size={16} strokeWidth={2} aria-hidden="true" />
                                <span>Tersalin</span>
                              </>
                            ) : (
                              <>
                                <Copy size={16} strokeWidth={2} aria-hidden="true" />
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
                          className="touch-target inline-flex items-center justify-center px-3 rounded-[var(--radius-md)] bg-[var(--beige)] text-[var(--ink)] hover:bg-[var(--beige-pressed)] border-0 cursor-pointer text-xs font-semibold"
                        >
                          Ubah
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeletingNoteTarget(item)}
                          className="touch-target inline-flex items-center justify-center px-3 rounded-[var(--radius-md)] border border-[var(--ink)] bg-[var(--terracotta)] text-[var(--ink)] cursor-pointer text-xs font-semibold"
                        >
                          Hapus
                        </button>
                      </div>
                    </div>

                    <p
                      className={`text-sm text-[var(--ink)] m-0 whitespace-pre-line leading-relaxed ${
                        item.type === 'quote'
                          ? 'font-serif border-l-2 border-[var(--terracotta)] pl-3 italic'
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
