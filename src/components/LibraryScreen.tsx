import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { Plus, Search, X } from 'lucide-react';
import type { Book, BookStatus, UserProfile, UserPurpose } from '../types';
import { DatabaseError, getAllBooks } from '../db/indexedDB';
import { matchesBookQuery, STATUS_LABELS } from '../utils/bookHelpers';
import { navigate } from '../utils/router';
import { BookFormModal } from './BookFormModal';
import { CoverImage } from './CoverImage';
import { StatusBadge } from './StatusBadge';

interface LibraryScreenProps {
  profile: UserProfile;
}

type StatusFilter = 'all' | BookStatus;
type SortOption = 'updated' | 'title' | 'progress';

const PURPOSE_SUBTITLE: Record<UserPurpose, string> = {
  daily_log: 'Catat progres bacaan harianmu.',
  yearly_goal: 'Pantau kemajuan menuju target tahunan.',
  study_research: 'Kelola daftar bacaan dan catatan riset.',
  collection: 'Katalog koleksi buku pribadimu.',
};

const FILTER_OPTIONS: readonly { key: StatusFilter; label: string }[] = [
  { key: 'all', label: 'Semua' },
  { key: 'want', label: STATUS_LABELS.want },
  { key: 'reading', label: STATUS_LABELS.reading },
  { key: 'paused', label: STATUS_LABELS.paused },
  { key: 'read', label: STATUS_LABELS.read },
];

export function LibraryScreen({ profile }: LibraryScreenProps) {
  const containerRef = useRef<HTMLElement | null>(null);
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('updated');
  const [formOpen, setFormOpen] = useState(false);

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
    <section ref={containerRef} className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)] m-0">
            Halo, {profile.name}
          </h1>
          <p className="text-sm text-[var(--ink-secondary)] m-0 mt-0.5">
            {PURPOSE_SUBTITLE[profile.purpose]}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setFormOpen(true)}
          className="btn-primary"
        >
          <Plus size={18} aria-hidden="true" />
          <span>Tambah Buku</span>
        </button>
      </header>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            size={18}
            aria-hidden="true"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] pointer-events-none"
          />
          <label htmlFor="library-search" className="sr-only">
            Cari judul atau penulis buku
          </label>
          <input
            id="library-search"
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Cari judul atau penulis..."
            className="field-input pl-10 pr-10"
          />
          {searchInput ? (
            <button
              type="button"
              onClick={() => {
                setSearchInput('');
                setDebouncedQuery('');
              }}
              aria-label="Hapus pencarian"
              className="touch-target absolute right-0 top-1/2 -translate-y-1/2 inline-flex items-center justify-center bg-transparent border-0 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              <X size={16} aria-hidden="true" />
            </button>
          ) : null}
        </div>

        <div className="sm:w-52">
          <label htmlFor="library-sort" className="sr-only">
            Urutkan daftar buku
          </label>
          <select
            id="library-sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="field-input"
          >
            <option value="updated">Urut: Terakhir diubah</option>
            <option value="title">Urut: Judul A sampai Z</option>
            <option value="progress">Urut: Progres tertinggi</option>
          </select>
        </div>
      </div>

      <div
        role="group"
        aria-label="Filter status buku"
        className="flex items-center gap-2 overflow-x-auto pb-1"
      >
        {FILTER_OPTIONS.map((opt) => {
          const active = statusFilter === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              onClick={() => setStatusFilter(opt.key)}
              aria-pressed={active}
              className={`min-h-[44px] shrink-0 px-3.5 rounded-[var(--radius-full)] border text-sm font-semibold cursor-pointer transition-colors ${
                active
                  ? 'bg-[var(--status-reading)] border-[var(--ink-primary)] text-[var(--ink-primary)]'
                  : 'bg-[var(--surface-card)] border-[var(--border-strong)] text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]'
              }`}
            >
              {opt.label} ({counts[opt.key]})
            </button>
          );
        })}
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="surface-card p-4 bg-[var(--danger-bg)] border-[var(--danger-border)] text-[var(--danger-ink)] text-sm flex items-center justify-between gap-3"
        >
          <span>{errorMsg}</span>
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
        <p className="text-sm text-[var(--ink-secondary)] py-6 m-0">
          Memuat daftar buku...
        </p>
      ) : books.length === 0 ? (
        <div className="surface-card p-6 text-center space-y-3">
          <p className="text-sm text-[var(--ink-secondary)] m-0">
            Belum ada buku di daftar bacaanmu.
          </p>
          <button
            type="button"
            onClick={() => setFormOpen(true)}
            className="btn-primary"
          >
            <Plus size={18} aria-hidden="true" />
            <span>Tambah Buku</span>
          </button>
        </div>
      ) : filteredBooks.length === 0 ? (
        <div className="surface-card p-6 text-center space-y-3">
          <p className="text-sm text-[var(--ink-secondary)] m-0">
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
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
          {filteredBooks.map((book) => {
            const showProgress =
              book.status === 'reading' || book.status === 'paused';
            return (
              <button
                key={book.id}
                type="button"
                onClick={() => navigate(`/book/${encodeURIComponent(book.id)}`)}
                className="surface-card p-3 text-left flex flex-col gap-2.5 cursor-pointer hover:border-[var(--border-strong)] transition-colors"
              >
                <CoverImage
                  bookId={book.id}
                  title={book.title}
                  className="w-full aspect-[2/3]"
                />
                <div className="min-w-0 flex-1 flex flex-col gap-1">
                  <h2 className="text-sm font-bold text-[var(--ink-primary)] m-0 line-clamp-2 leading-snug">
                    {book.title}
                  </h2>
                  <p className="text-xs text-[var(--ink-secondary)] m-0 truncate">
                    {book.author || 'Penulis tidak diketahui'}
                  </p>
                  <div className="pt-1 mt-auto space-y-1.5">
                    <StatusBadge status={book.status} />
                    {showProgress ? (
                      <div className="space-y-1">
                        <div className="w-full h-1.5 rounded-[var(--radius-full)] bg-[var(--surface-subtle)] border border-[var(--border-subtle)] overflow-hidden">
                          <div
                            className="h-full bg-[var(--ink-primary)]"
                            style={{ width: `${book.percent}%` }}
                          />
                        </div>
                        <span className="block text-[11px] font-semibold text-[var(--ink-secondary)]">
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
