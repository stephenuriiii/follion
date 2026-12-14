import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { Check, Copy, Plus, Star } from 'lucide-react';
import type { Book, BookNote, NoteType, ProgressLog } from '../types';
import {
  DatabaseError,
  getAllBooks,
  getAllNotes,
  getAllProgressLogs,
} from '../db/indexedDB';
import { normalizeSearchText } from '../utils/bookHelpers';
import { formatDateId, toLocalYmd } from '../utils/dateHelpers';
import { navigate } from '../utils/router';
import { CoverImage } from './CoverImage';
import { SearchInput, SelectField } from './FormFields';
import { NoteFormModal } from './NoteFormModal';

type JournalFilter = 'all' | NoteType;

type TimelineItem =
  | {
      kind: 'note';
      id: string;
      bookId: string;
      date: string;
      sortKey: string;
      note: BookNote;
    }
  | {
      kind: 'progress';
      id: string;
      bookId: string;
      date: string;
      sortKey: string;
      log: ProgressLog;
    };

export function JournalScreen() {
  const containerRef = useRef<HTMLElement | null>(null);
  const [books, setBooks] = useState<Book[]>([]);
  const [notes, setNotes] = useState<BookNote[]>([]);
  const [logs, setLogs] = useState<ProgressLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [typeFilter, setTypeFilter] = useState<JournalFilter>('all');
  const [bookFilter, setBookFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [includeProgress, setIncludeProgress] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [allBooks, allNotes, allLogs] = await Promise.all([
        getAllBooks(),
        getAllNotes(),
        getAllProgressLogs(),
      ]);
      setBooks(allBooks);
      setNotes(allNotes);
      setLogs(allLogs);
    } catch (err) {
      if (err instanceof DatabaseError) {
        setErrorMsg(err.userMessage);
      } else {
        setErrorMsg('Gagal memuat jurnal membaca.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const tween = gsap.fromTo(
      el,
      { opacity: 0, y: 6 },
      { opacity: 1, y: 0, duration: 0.2, ease: 'power2.out' }
    );
    return () => {
      tween.kill();
    };
  }, []);

  const bookMap = useMemo(() => {
    const map = new Map<string, Book>();
    for (const b of books) map.set(b.id, b);
    return map;
  }, [books]);

  const groupedTimeline = useMemo(() => {
    const normalizedQuery = normalizeSearchText(query);
    const items: TimelineItem[] = [];

    for (const note of notes) {
      if (typeFilter !== 'all' && note.type !== typeFilter) continue;
      if (bookFilter !== 'all' && note.bookId !== bookFilter) continue;
      const book = bookMap.get(note.bookId);
      if (normalizedQuery) {
        const hay = `${normalizeSearchText(note.text)} ${normalizeSearchText(
          book?.title ?? ''
        )}`;
        if (!hay.includes(normalizedQuery)) continue;
      }
      const localDate = toLocalYmd(new Date(note.createdAt));
      items.push({
        kind: 'note',
        id: `note_${note.id}`,
        bookId: note.bookId,
        date: localDate,
        sortKey: `${localDate}|${note.createdAt}`,
        note,
      });
    }

    if (includeProgress) {
      for (const log of logs) {
        if (bookFilter !== 'all' && log.bookId !== bookFilter) continue;
        const book = bookMap.get(log.bookId);
        if (normalizedQuery) {
          const hay = `${normalizeSearchText(log.note)} ${normalizeSearchText(
            book?.title ?? ''
          )}`;
          if (!hay.includes(normalizedQuery)) continue;
        }
        items.push({
          kind: 'progress',
          id: `log_${log.id}`,
          bookId: log.bookId,
          date: log.date,
          sortKey: `${log.date}|${log.createdAt}`,
          log,
        });
      }
    }

    items.sort((a, b) => b.sortKey.localeCompare(a.sortKey));

    const groups: Array<{ date: string; items: TimelineItem[] }> = [];
    for (const item of items) {
      const last = groups[groups.length - 1];
      if (last && last.date === item.date) {
        last.items.push(item);
      } else {
        groups.push({ date: item.date, items: [item] });
      }
    }

    return groups;
  }, [notes, logs, includeProgress, typeFilter, bookFilter, query, bookMap]);

  async function handleCopyQuote(note: BookNote) {
    try {
      await navigator.clipboard.writeText(note.text);
      setCopiedId(note.id);
      window.setTimeout(() => {
        setCopiedId((curr) => (curr === note.id ? null : curr));
      }, 1800);
    } catch {
      setErrorMsg('Clipboard tidak tersedia pada peramban ini.');
    }
  }

  return (
    <section ref={containerRef} className="space-y-8 lg:space-y-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-[var(--ink)] m-0">
            Jurnal Membaca
          </h1>
          <p className="text-sm text-[var(--ink-70)] m-0 mt-1">
            Catatan, kutipan, dan riwayat bacaan dari seluruh buku.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setAddModalOpen(true)}
          disabled={books.length === 0}
          className="btn-primary"
        >
          <Plus size={20} strokeWidth={2} aria-hidden="true" />
          <span>Tambah Catatan</span>
        </button>
      </header>

      <div className="surface-card p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <SearchInput
            id="journal-search"
            label="Cari di dalam catatan dan kutipan"
            value={query}
            onChange={setQuery}
            placeholder="Cari teks catatan atau judul buku..."
          />

          <div>
            <label htmlFor="journal-book-filter" className="sr-only">
              Filter berdasarkan buku
            </label>
            <SelectField
              id="journal-book-filter"
              value={bookFilter}
              onChange={(e) => setBookFilter(e.target.value)}
              aria-label="Filter berdasarkan buku"
            >
              <option value="all">Semua buku</option>
              {books.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title}
                </option>
              ))}
            </SelectField>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 py-1">
            {(
              [
                { key: 'all', label: 'Semua' },
                { key: 'note', label: 'Catatan' },
                { key: 'quote', label: 'Kutipan' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setTypeFilter(opt.key)}
                aria-pressed={typeFilter === opt.key}
                className="chip-btn"
              >
                {opt.label}
              </button>
            ))}
          </div>

          <label className="min-h-[44px] inline-flex items-center gap-3 text-sm font-medium text-[var(--ink)] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeProgress}
              onChange={(e) => setIncludeProgress(e.target.checked)}
              className="w-4 h-4 accent-[var(--ink)]"
            />
            <span>Tampilkan entri progres membaca</span>
          </label>
        </div>
      </div>

      {errorMsg ? (
        <p role="alert" className="alert-banner-terracotta m-0 font-semibold">
          {errorMsg}
        </p>
      ) : null}

      {loading ? (
        <p className="text-sm text-[var(--ink-70)] py-4 m-0">
          Memuat jurnal...
        </p>
      ) : books.length === 0 ? (
        <div className="surface-card p-6 text-center space-y-4">
          <p className="text-sm text-[var(--ink-70)] m-0">
            Tambahkan buku terlebih dahulu di menu Buku untuk mulai menulis jurnal.
          </p>
          <button
            type="button"
            onClick={() => navigate('/books')}
            className="btn-secondary"
          >
            Buka Daftar Buku
          </button>
        </div>
      ) : groupedTimeline.length === 0 ? (
        <div className="surface-card p-6 text-center">
          <p className="text-sm text-[var(--ink-70)] m-0">
            Belum ada entri jurnal yang cocok dengan filter saat ini.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {groupedTimeline.map((group) => (
            <div key={group.date} className="space-y-3">
              <h2 className="text-sm font-bold text-[var(--ink-70)] m-0">
                {formatDateId(group.date, 'long')}
              </h2>

              <div className="space-y-3">
                {group.items.map((item) => {
                  const book = bookMap.get(item.bookId);
                  const bookTitle = book?.title ?? 'Buku tidak ditemukan';

                  if (item.kind === 'note') {
                    const note = item.note;
                    return (
                      <article
                        key={item.id}
                        className="surface-card p-4 sm:p-5 flex items-start gap-4"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            navigate(`/book/${encodeURIComponent(item.bookId)}`)
                          }
                          aria-label={`Buka detail ${bookTitle}`}
                          className="shrink-0 bg-transparent border-0 p-0 cursor-pointer rounded-[var(--radius-sm)]"
                        >
                          <CoverImage
                            bookId={item.bookId}
                            title={bookTitle}
                            size="sm"
                            className="w-10 h-14"
                          />
                        </button>

                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                navigate(`/book/${encodeURIComponent(item.bookId)}`)
                              }
                              className="font-serif text-sm font-bold text-[var(--ink)] bg-transparent border-0 p-0 text-left hover:underline cursor-pointer"
                            >
                              {bookTitle}
                            </button>

                            <div className="flex items-center gap-2">
                              <span
                                className={`text-xs font-semibold px-2.5 py-0.5 rounded-[var(--radius-sm)] text-[var(--ink)] ${
                                  note.type === 'quote'
                                    ? 'bg-[var(--terracotta)]'
                                    : 'bg-[var(--beige)]'
                                }`}
                              >
                                {note.type === 'quote' ? 'Kutipan' : 'Catatan'}
                              </span>
                              {note.page != null ? (
                                <span className="text-xs text-[var(--ink-70)] tabular-nums">
                                  hal. {note.page}
                                </span>
                              ) : null}
                              {note.favorite ? (
                                <Star
                                  size={16}
                                  strokeWidth={2}
                                  fill="currentColor"
                                  aria-label="Favorit"
                                  className="text-[var(--ink)]"
                                />
                              ) : null}
                            </div>
                          </div>

                          <p
                            className={`text-sm text-[var(--ink)] m-0 whitespace-pre-line leading-relaxed ${
                              note.type === 'quote'
                                ? 'font-serif border-l-2 border-[var(--terracotta)] pl-3 italic'
                                : ''
                            }`}
                          >
                            {note.text}
                          </p>

                          {note.type === 'quote' ? (
                            <div className="pt-1">
                              <button
                                type="button"
                                onClick={() => void handleCopyQuote(note)}
                                className="touch-target inline-flex items-center gap-2 px-3 rounded-[var(--radius-md)] bg-[var(--beige)] hover:bg-[var(--beige-pressed)] border-0 text-xs font-semibold text-[var(--ink)] cursor-pointer"
                              >
                                {copiedId === note.id ? (
                                  <>
                                    <Check size={16} strokeWidth={2} aria-hidden="true" />
                                    <span>Tersalin</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy size={16} strokeWidth={2} aria-hidden="true" />
                                    <span>Salin Kutipan</span>
                                  </>
                                )}
                              </button>
                            </div>
                          ) : null}
                        </div>
                      </article>
                    );
                  }

                  const log = item.log;
                  return (
                    <article
                      key={item.id}
                      className="rounded-[var(--radius-lg)] border border-[var(--beige)] bg-[var(--beige)]/45 p-4 sm:p-5 flex items-start gap-4"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          navigate(`/book/${encodeURIComponent(item.bookId)}`)
                        }
                        aria-label={`Buka detail ${bookTitle}`}
                        className="shrink-0 bg-transparent border-0 p-0 cursor-pointer rounded-[var(--radius-sm)]"
                      >
                        <CoverImage
                          bookId={item.bookId}
                          title={bookTitle}
                          size="sm"
                          className="w-10 h-14"
                        />
                      </button>

                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              navigate(`/book/${encodeURIComponent(item.bookId)}`)
                            }
                            className="font-serif text-sm font-bold text-[var(--ink)] bg-transparent border-0 p-0 text-left hover:underline cursor-pointer"
                          >
                            {bookTitle}
                          </button>

                          <span className="text-xs font-semibold px-2.5 py-0.5 rounded-[var(--radius-sm)] bg-[var(--ink)] text-[var(--cream)]">
                            Progres
                          </span>
                        </div>

                        <p className="text-sm font-semibold text-[var(--ink)] m-0 tabular-nums">
                          {log.page !== null
                            ? `Mencapai halaman ${log.page} (${log.percent}%)`
                            : `Mencapai ${log.percent}%`}
                          {log.pagesRead > 0 ? ` (+${log.pagesRead} halaman)` : ''}
                        </p>

                        {log.note ? (
                          <p className="text-sm text-[var(--ink-70)] m-0">
                            {log.note}
                          </p>
                        ) : null}
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      <NoteFormModal
        open={addModalOpen}
        books={books}
        onClose={() => setAddModalOpen(false)}
        onSaved={(savedNote) => {
          setAddModalOpen(false);
          setNotes((prev) => [savedNote, ...prev]);
        }}
      />
    </section>
  );
}
