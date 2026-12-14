import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { Plus } from 'lucide-react';
import type { Book, BookStatus } from '../types';
import { DatabaseError, getAllBooks } from '../db/indexedDB';
import { matchesBookQuery, STATUS_LABELS } from '../utils/bookHelpers';
import { navigate } from '../utils/router';
import { BookFormModal } from './BookFormModal';
import { CoverImage } from './CoverImage';
import { SearchInput, SelectField } from './FormFields';
import { StatusBadge } from './StatusBadge';

interface LibraryScreenProps {
  initialStatus?: BookStatus;
}

type StatusFilter = 'all' | BookStatus;
type SortOption = 'updated' | 'title' | 'progress';

const FILTER_OPTIONS: readonly { key: StatusFilter; label: string }[] = [
  { key: 'all', label: 'Semua' },
  { key: 'want', label: STATUS_LABELS.want },
  { key: 'reading', label: STATUS_LABELS.reading },
  { key: 'paused', label: STATUS_LABELS.paused },
  { key: 'read', label: STATUS_LABELS.read },
];

export function LibraryScreen({ initialStatus }: LibraryScreenProps) {
  const containerRef = useRef<HTMLElement | null>(null);
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(
    initialStatus ?? 'all'
  );
  const [sortBy, setSortBy] = useState<SortOption>('updated');
  const [formOpen, setFormOpen] = useState(false);

  useEffect(() => {
    setStatusFilter(initialStatus ?? 'all');
  }, [initialStatus]);

  async function loadBooks() {
    setLoading(true);
    setErrorMsg(null);
    try {
      const list = await getAllBooks();
      setBooks(list);
    } catch (err) {
      if (err instanceof DatabaseError) {
        setErrorMsg(err.userMessage);
      } else {
        setErrorMsg('Gagal memuat daftar buku.');
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadBooks();
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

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

  const counts = useMemo(() => {
    const map: Record<StatusFilter, number> = {
      all: books.length,
      want: 0,
      reading: 0,
      paused: 0,
      read: 0,
    };
    for (const book of books) {
      map[book.status] += 1;
    }
    return map;
  }, [books]);

  const filteredBooks = useMemo(() => {
    const list = books.filter((book) => {
      if (statusFilter !== 'all' && book.status !== statusFilter) return false;
      return matchesBookQuery(book, debouncedQuery);
    });

    const sorted = [...list];
    if (sortBy === 'title') {
      sorted.sort((a, b) => a.title.localeCompare(b.title, 'id'));
    } else if (sortBy === 'progress') {
      sorted.sort(
        (a, b) =>
          b.percent - a.percent || b.updatedAt.localeCompare(a.updatedAt)
      );
    } else {
      sorted.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    }
    return sorted;
  }, [books, statusFilter, debouncedQuery, sortBy]);

  return (
    <section ref={containerRef} className="space-y-8 lg:space-y-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-[var(--ink)] m-0">
            Buku{' '}
            <span className="font-sans text-lg font-semibold text-[var(--ink-70)] tabular-nums">
              ({books.length})
            </span>
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setFormOpen(true)}
          className="btn-primary"
        >
          <Plus size={20} strokeWidth={2} aria-hidden="true" />
          <span>Tambah Buku</span>
        </button>
      </header>

      <div>
        <div className="flex flex-col sm:flex-row gap-3">
          <SearchInput
            id="library-search"
            label="Cari judul atau penulis buku"
            value={searchInput}
            onChange={setSearchInput}
            onClear={() => setDebouncedQuery('')}
            placeholder="Cari judul atau penulis..."
            className="flex-1"
          />

          <div className="sm:w-56">
            <label htmlFor="library-sort" className="sr-only">
              Urutkan daftar buku
            </label>
            <SelectField
              id="library-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Urutkan daftar buku"
            >
              <option value="updated">Urut: Terakhir diubah</option>
              <option value="title">Urut: Judul A sampai Z</option>
              <option value="progress">Urut: Progres tertinggi</option>
            </SelectField>
          </div>
        </div>

        <div
          role="group"
          aria-label="Filter status buku"
          className="bleed-row flex items-center gap-2 overflow-x-auto no-scrollbar mt-2 py-1"
        >
          {FILTER_OPTIONS.map((opt) => {
            const active = statusFilter === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setStatusFilter(opt.key)}
                aria-pressed={active}
                className="chip-btn tabular-nums"
              >
                {opt.label} ({counts[opt.key]})
              </button>
            );
          })}
        </div>

        <div className="mt-4">
          {errorMsg ? (
            <div
              role="alert"
              className="alert-banner-terracotta flex items-center justify-between gap-3"
            >
              <span className="font-semibold">{errorMsg}</span>
              <button
                type="button"
                onClick={() => void loadBooks()}
                className="btn-secondary text-xs"
              >
                Muat Ulang
              </button>
            </div>
          ) : null}

          {loading ? (
            <p className="text-sm text-[var(--ink-70)] py-6 m-0">
              Memuat daftar buku...
            </p>
          ) : books.length === 0 ? (
            <div className="surface-card p-6 text-center space-y-4">
              <p className="text-sm text-[var(--ink-70)] m-0">
                Belum ada buku di daftar bacaanmu.
              </p>
              <button
                type="button"
                onClick={() => setFormOpen(true)}
                className="btn-primary"
              >
                <Plus size={20} strokeWidth={2} aria-hidden="true" />
                <span>Tambah Buku</span>
              </button>
            </div>
          ) : filteredBooks.length === 0 ? (
            <div className="surface-card p-6 text-center space-y-4">
              <p className="text-sm text-[var(--ink-70)] m-0">
                Tidak ada buku yang cocok dengan pencarian atau filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setDebouncedQuery('');
                  setStatusFilter('all');
                }}
                className="btn-secondary"
              >
                Reset Filter
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
              {filteredBooks.map((book) => {
                const showProgress =
                  book.status === 'reading' || book.status === 'paused';
                return (
                  <button
                    key={book.id}
                    type="button"
                    onClick={() => navigate(`/book/${encodeURIComponent(book.id)}`)}
                    className="surface-card p-4 text-left flex flex-col cursor-pointer hover:border-[var(--ink-50)] transition-colors"
                  >
                    <CoverImage
                      bookId={book.id}
                      title={book.title}
                      className="w-full aspect-[2/3]"
                    />
                    <div className="min-w-0 flex-1 flex flex-col mt-3">
                      <h2 className="font-serif text-sm font-bold text-[var(--ink)] m-0 line-clamp-2 leading-snug">
                        {book.title}
                      </h2>
                      <p className="text-xs text-[var(--ink-70)] m-0 mt-1 truncate">
                        {book.author || 'Penulis tidak diketahui'}
                      </p>
                      <div className="mt-auto pt-2 space-y-2">
                        <StatusBadge status={book.status} />
                        {showProgress ? (
                          <div className="space-y-1">
                            <div className="w-full h-1.5 rounded-[var(--radius-full)] bg-[var(--beige)] overflow-hidden">
                              <div
                                className="h-full bg-[var(--ink)]"
                                style={{ width: `${book.percent}%` }}
                              />
                            </div>
                            <span className="block text-[11px] font-semibold text-[var(--ink-70)] tabular-nums">
                              {book.percent}%
                              {book.totalPages
                                ? ` (${book.currentPage}/${book.totalPages} hal.)`
                                : ''}
                            </span>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <BookFormModal
        open={formOpen}
        book={null}
        onClose={() => setFormOpen(false)}
        onSaved={(saved) => {
          setFormOpen(false);
          setBooks((prev) => [saved, ...prev.filter((b) => b.id !== saved.id)]);
        }}
      />
    </section>
  );
}
