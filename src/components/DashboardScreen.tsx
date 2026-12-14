import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { BookPlus, NotebookPen } from 'lucide-react';
import type { Book, BookNote, ProgressLog, UserProfile, YearlyGoal } from '../types';
import {
  DatabaseError,
  getDashboardData,
  putBook,
} from '../db/indexedDB';
import {
  applyManualStatusChange,
  buildDashboardContextLine,
  buildRecentActivity,
  computeWeeklyReadingBars,
  computeYearlyGoalSummary,
  estimateBookFinish,
  pickQuoteOfTheDay,
} from '../utils/bookHelpers';
import {
  formatDateId,
  formatTodayLongId,
  getGreetingByHour,
  today,
} from '../utils/dateHelpers';
import { useProfile } from '../utils/profileStore';
import { navigate } from '../utils/router';
import {
  calculateReadingStreak,
  getStreakStatusLabel,
} from '../utils/streakLogic';
import { Avatar } from './Avatar';
import { BookFormModal } from './BookFormModal';
import { ConfirmDialog } from './ConfirmDialog';
import { CoverImage } from './CoverImage';
import { NoteFormModal } from './NoteFormModal';
import { ProgressLogModal } from './ProgressLogModal';

interface DashboardScreenProps {
  profile: UserProfile;
}

let hasPlayedDashboardIntro = false;

interface DeltaSnapshot {
  bookId: string;
  percent: number;
  weeklyTotal: number;
  streak: number;
  finished: number;
}

export function DashboardScreen({ profile }: DashboardScreenProps) {
  const rootRef = useRef<HTMLElement | null>(null);
  const heroTrackRef = useRef<HTMLDivElement | null>(null);
  const introPlayedThisMountRef = useRef(false);
  const pendingDeltaRef = useRef<DeltaSnapshot | null>(null);
  const [deltaSeq, setDeltaSeq] = useState(0);
  const { avatarUrl } = useProfile();

  const [books, setBooks] = useState<Book[]>([]);
  const [logs, setLogs] = useState<ProgressLog[]>([]);
  const [notes, setNotes] = useState<BookNote[]>([]);
  const [yearlyGoal, setYearlyGoal] = useState<YearlyGoal | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeSlide, setActiveSlide] = useState(0);

  const [addBookOpen, setAddBookOpen] = useState(false);
  const [addNoteOpen, setAddNoteOpen] = useState(false);
  const [loggingBook, setLoggingBook] = useState<Book | null>(null);
  const [markReadOffer, setMarkReadOffer] = useState<{
    book: Book;
    finishedAt: string;
  } | null>(null);

  const loadDashboard = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setErrorMsg(null);
    try {
      const data = await getDashboardData();
      setBooks(data.books);
      setLogs(data.progressLogs);
      setNotes(data.notes);
      setYearlyGoal(data.yearlyGoal);
    } catch (err) {
      if (err instanceof DatabaseError) {
        setErrorMsg(err.userMessage);
      } else {
        setErrorMsg('Gagal memuat ringkasan dashboard.');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard(false);
  }, [loadDashboard]);

  const todayYmd = today();

  const derived = useMemo(() => {
    const readingBooks = books
      .filter((b) => b.status === 'reading')
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

    const wantBooks = books
      .filter((b) => b.status === 'want')
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 8);

    const readBooks = books
      .filter((b) => b.status === 'read')
      .sort((a, b) => {
        const dateA = a.finishedAt ?? a.updatedAt.slice(0, 10);
        const dateB = b.finishedAt ?? b.updatedAt.slice(0, 10);
        return (
          dateB.localeCompare(dateA) || b.updatedAt.localeCompare(a.updatedAt)
        );
      })
      .slice(0, 8);

    const logsByBook = new Map<string, ProgressLog[]>();
    for (const log of logs) {
      const arr = logsByBook.get(log.bookId);
      if (arr) {
        arr.push(log);
      } else {
        logsByBook.set(log.bookId, [log]);
      }
    }

    const streak = calculateReadingStreak(logs, todayYmd);
    const streakLabel = getStreakStatusLabel(streak);
    const goalSummary = computeYearlyGoalSummary(books, yearlyGoal, todayYmd);
    const weekly = computeWeeklyReadingBars(logs, todayYmd);
    const todayDay = weekly.days.find((d) => d.isToday);
    const pagesToday = todayDay?.pages ?? 0;

    const contextLine = buildDashboardContextLine({
      totalBooks: books.length,
      readingCount: readingBooks.length,
      pagesToday,
      loggedToday: streak.loggedToday,
      currentStreak: streak.currentStreak,
    });

    const quoteOfDay = pickQuoteOfTheDay(notes, todayYmd);
    const quoteBook = quoteOfDay
      ? books.find((b) => b.id === quoteOfDay.bookId) ?? null
      : null;

    const recentActivity = buildRecentActivity(books, logs, notes, 5, todayYmd);

    return {
      readingBooks,
      wantBooks,
      readBooks,
      logsByBook,
      streak,
      streakLabel,
      goalSummary,
      weekly,
      contextLine,
      quoteOfDay,
      quoteBook,
      recentActivity,
    };
  }, [books, logs, notes, yearlyGoal, todayYmd]);

  useEffect(() => {
    if (activeSlide >= derived.readingBooks.length) {
      setActiveSlide(0);
    }
  }, [activeSlide, derived.readingBooks.length]);

  // Animasi masuk GSAP (hanya tampilan pertama per sesi; kunjungan ulang fade singkat)
  useEffect(() => {
    if (loading || introPlayedThisMountRef.current) return;
    const root = rootRef.current;
    if (!root) return;
    introPlayedThisMountRef.current = true;

    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    if (reduceMotion) {
      hasPlayedDashboardIntro = true;
      return;
    }

    const ctx = gsap.context(() => {
      if (!hasPlayedDashboardIntro) {
        hasPlayedDashboardIntro = true;

        const blocks = root.querySelectorAll('[data-dash-block]');
        if (blocks.length > 0) {
          gsap.fromTo(
            blocks,
            { opacity: 0, y: 12 },
            {
              opacity: 1,
              y: 0,
              duration: 0.42,
              stagger: 0.07,
              ease: 'power2.out',
            }
          );
        }

        const countEls = root.querySelectorAll<HTMLElement>('[data-count-to]');
        countEls.forEach((el) => {
          const target = Number(el.dataset.countTo ?? '0');
          const suffix = el.dataset.countSuffix ?? '';
          if (!Number.isFinite(target) || target <= 0) return;
          const counter = { val: 0 };
          gsap.to(counter, {
            val: target,
            duration: 0.8,
            ease: 'power2.out',
            onUpdate: () => {
              el.textContent = `${Math.round(counter.val)}${suffix}`;
            },
          });
        });

        const rings = root.querySelectorAll<SVGCircleElement>('[data-hero-ring]');
        rings.forEach((ring) => {
          const targetOffset = Number(ring.dataset.ringOffset ?? '100');
          gsap.fromTo(
            ring,
            { strokeDashoffset: 100 },
            {
              strokeDashoffset: targetOffset,
              duration: 0.9,
              ease: 'power2.out',
            }
          );
        });

        const goalBar = root.querySelector<HTMLElement>('[data-goal-bar]');
        if (goalBar) {
          gsap.fromTo(
            goalBar,
            { scaleX: 0 },
            {
              scaleX: 1,
              duration: 0.9,
              ease: 'power2.out',
              transformOrigin: 'left center',
            }
          );
        }

        const weekBars = root.querySelectorAll<HTMLElement>('[data-week-bar]');
        if (weekBars.length > 0) {
          gsap.fromTo(
            weekBars,
            { scaleY: 0 },
            {
              scaleY: 1,
              duration: 0.65,
              stagger: 0.04,
              ease: 'power2.out',
              transformOrigin: 'bottom center',
            }
          );
        }
      } else {
        gsap.fromTo(
          root,
          { opacity: 0 },
          { opacity: 1, duration: 0.15, ease: 'power2.out' }
        );
      }
    }, root);

    return () => ctx.revert();
  }, [loading]);

  // Animasi nilai lama ke baru setelah Catat progres dari dashboard
  useEffect(() => {
    if (deltaSeq === 0) return;
    const delta = pendingDeltaRef.current;
    if (!delta) return;
    pendingDeltaRef.current = null;

    const root = rootRef.current;
    if (!root) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      const targetBook = derived.readingBooks.find(
        (b) => b.id === delta.bookId
      );
      if (targetBook) {
        const ring = root.querySelector<SVGCircleElement>(
          `[data-hero-ring="${targetBook.id}"]`
        );
        if (ring) {
          gsap.fromTo(
            ring,
            { strokeDashoffset: 100 - delta.percent },
            {
              strokeDashoffset: 100 - targetBook.percent,
              duration: 0.75,
              ease: 'power2.out',
            }
          );
        }

        const pctEl = root.querySelector<HTMLElement>(
          `[data-hero-pct="${targetBook.id}"]`
        );
        if (pctEl) {
          const counter = { val: delta.percent };
          gsap.to(counter, {
            val: targetBook.percent,
            duration: 0.75,
            ease: 'power2.out',
            onUpdate: () => {
              pctEl.textContent = `${Math.round(counter.val)}%`;
            },
          });
        }
      }

      const weekEl = root.querySelector<HTMLElement>('[data-week-total]');
      if (weekEl) {
        const counter = { val: delta.weeklyTotal };
        gsap.to(counter, {
          val: derived.weekly.totalPages,
          duration: 0.75,
          ease: 'power2.out',
          onUpdate: () => {
            weekEl.textContent = `${Math.round(counter.val)} hal.`;
          },
        });
      }

      const streakEl = root.querySelector<HTMLElement>('[data-streak-num]');
      if (streakEl) {
        const counter = { val: delta.streak };
        gsap.to(counter, {
          val: derived.streak.currentStreak,
          duration: 0.75,
          ease: 'power2.out',
          onUpdate: () => {
            streakEl.textContent = String(Math.round(counter.val));
          },
        });
      }
    }, root);

    return () => ctx.revert();
  }, [deltaSeq, derived.readingBooks, derived.weekly.totalPages, derived.streak.currentStreak]);

  const greeting = getGreetingByHour();
  const formattedToday = formatTodayLongId();

  if (loading) {
    return (
      <section aria-busy="true" aria-label="Memuat dashboard" className="space-y-8">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full skeleton-pulse shrink-0" />
          <div className="space-y-2 flex-1 max-w-sm">
            <div className="h-7 w-48 skeleton-pulse" />
            <div className="h-4 w-64 skeleton-pulse" />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-8">
          <div className="md:col-span-7 space-y-6">
            <div className="h-52 w-full skeleton-pulse" />
            <div className="h-12 w-full skeleton-pulse" />
            <div className="h-48 w-full skeleton-pulse" />
          </div>
          <div className="md:col-span-5 space-y-6">
            <div className="h-40 w-full skeleton-pulse" />
            <div className="h-36 w-full skeleton-pulse" />
          </div>
        </div>
      </section>
    );
  }

  return (
    <section ref={rootRef} className="space-y-8 lg:space-y-10">
      <header data-dash-block className="flex items-start gap-4">
        <button
          type="button"
          onClick={() => navigate('/profile')}
          aria-label="Buka profil"
          className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full bg-transparent border-0 p-0 cursor-pointer shrink-0"
        >
          <Avatar name={profile.name} avatarUrl={avatarUrl} size={40} />
        </button>

        <div className="min-w-0 flex-1">
          <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-[var(--ink)] m-0 leading-tight">
            {greeting}, {profile.name}
          </h1>
          <p className="text-xs font-semibold text-[var(--ink-70)] m-0 mt-1">
            {formattedToday}
          </p>
          <p className="text-sm text-[var(--ink)] m-0 mt-2">
            {derived.contextLine}
          </p>
        </div>
      </header>

      {errorMsg ? (
        <div
          role="alert"
          className="alert-banner-terracotta flex items-center justify-between gap-3"
        >
          <span className="font-semibold">{errorMsg}</span>
          <button
            type="button"
            onClick={() => void loadDashboard(false)}
            className="btn-secondary text-xs"
          >
            Muat Ulang
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Kolom lebar */}
        <div className="md:col-span-7 space-y-8 lg:space-y-10 min-w-0">
          <section aria-labelledby="hero-reading-heading" data-dash-block>
            <h2
              id="hero-reading-heading"
              className="font-serif text-lg font-bold text-[var(--ink)] m-0 mb-3"
            >
              Sedang dibaca
            </h2>

            {derived.readingBooks.length === 0 ? (
              <div
                data-surface="ink"
                className="relative bg-[var(--ink)] text-[var(--cream)] rounded-[var(--radius-hero)] p-6 overflow-hidden"
              >
                <svg
                  aria-hidden="true"
                  width="18"
                  height="26"
                  viewBox="0 0 18 26"
                  className="absolute top-0 right-5 pointer-events-none"
                >
                  <path d="M0 0H18V26L9 20L0 26V0Z" fill="var(--terracotta)" />
                </svg>
                <p className="font-serif text-lg font-bold m-0 pr-8">
                  {books.length === 0
                    ? 'Belum ada buku di koleksimu.'
                    : 'Tidak ada buku yang sedang dibaca.'}
                </p>
                <p className="text-sm text-[var(--cream-75)] m-0 mt-1.5">
                  {books.length === 0
                    ? 'Mulai dengan menambahkan buku pertama ke daftar bacaanmu.'
                    : 'Pilih satu buku dari antrean baca untuk mulai mencatat progres.'}
                </p>
                <div className="mt-5">
                  <button
                    type="button"
                    onClick={() =>
                      books.length === 0
                        ? setAddBookOpen(true)
                        : navigate('/books?status=want')
                    }
                    className="min-h-[44px] px-5 rounded-[var(--radius-md)] bg-[var(--cream)] text-[var(--ink)] font-semibold text-sm border-0 cursor-pointer hover:opacity-90"
                  >
                    {books.length === 0 ? 'Tambah buku' : 'Mulai baca'}
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <div
                  ref={heroTrackRef}
                  onScroll={(e) => {
                    const el = e.currentTarget;
                    if (el.clientWidth > 0) {
                      const step = el.clientWidth + 16;
                      const idx = Math.min(
                        derived.readingBooks.length - 1,
                        Math.round(el.scrollLeft / step)
                      );
                      setActiveSlide(idx);
                    }
                  }}
                  className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar gap-4"
                >
                  {derived.readingBooks.map((book) => {
                    const bookLogs = derived.logsByBook.get(book.id) ?? [];
                    const estimate = estimateBookFinish(
                      book,
                      bookLogs,
                      todayYmd
                    );
                    const remaining =
                      book.totalPages && book.totalPages > 0
                        ? Math.max(0, book.totalPages - book.currentPage)
                        : null;
                    const ringOffset = 100 - book.percent;

                    return (
                      <article
                        key={book.id}
                        data-surface="ink"
                        className="relative w-full shrink-0 snap-center bg-[var(--ink)] text-[var(--cream)] rounded-[var(--radius-hero)] p-5 sm:p-6 overflow-hidden"
                      >
                        <svg
                          aria-hidden="true"
                          width="18"
                          height="26"
                          viewBox="0 0 18 26"
                          className="absolute top-0 right-5 pointer-events-none"
                        >
                          <path
                            d="M0 0H18V26L9 20L0 26V0Z"
                            fill="var(--terracotta)"
                          />
                        </svg>

                        <div className="flex flex-col min-[420px]:flex-row gap-5 items-start">
                          <button
                            type="button"
                            onClick={() =>
                              navigate(`/book/${encodeURIComponent(book.id)}`)
                            }
                            className="flex gap-4 items-start text-left bg-transparent border-0 p-0 cursor-pointer flex-1 min-w-0 pr-6"
                          >
                            <CoverImage
                              bookId={book.id}
                              title={book.title}
                              size="md"
                              className="w-20 sm:w-24 aspect-[2/3] shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <h3 className="font-serif text-lg sm:text-xl font-bold text-[var(--cream)] m-0 line-clamp-2 leading-snug">
                                {book.title}
                              </h3>
                              <p className="text-sm text-[var(--cream-75)] m-0 mt-1 truncate">
                                {book.author || 'Penulis tidak diketahui'}
                              </p>
                              <div className="mt-3 space-y-1 text-xs text-[var(--cream-75)] tabular-nums">
                                <p className="m-0 font-semibold text-[var(--cream)]">
                                  {book.totalPages
                                    ? `Halaman ${book.currentPage} dari ${book.totalPages}`
                                    : 'Mode persentase'}
                                  {remaining !== null
                                    ? ` (sisa ${remaining} hal.)`
                                    : ''}
                                </p>
                                {estimate ? (
                                  <p className="m-0">
                                    Perkiraan selesai:{' '}
                                    {formatDateId(estimate.estimatedDate)} (perkiraan)
                                  </p>
                                ) : null}
                              </div>
                            </div>
                          </button>

                          <div className="flex min-[420px]:flex-col items-center justify-between min-[420px]:justify-center gap-4 w-full min-[420px]:w-auto pt-3 min-[420px]:pt-0 border-t min-[420px]:border-t-0 border-[var(--cream-20)] shrink-0">
                            <div className="relative w-20 h-20 flex items-center justify-center shrink-0">
                              <svg
                                role="img"
                                aria-label={`Progres membaca ${book.percent} persen`}
                                viewBox="0 0 88 88"
                                className="w-full h-full block -rotate-90"
                              >
                                <circle
                                  cx="44"
                                  cy="44"
                                  r="36"
                                  fill="none"
                                  stroke="var(--cream-20)"
                                  strokeWidth="7"
                                />
                                <circle
                                  cx="44"
                                  cy="44"
                                  r="36"
                                  fill="none"
                                  stroke="var(--terracotta)"
                                  strokeWidth="7"
                                  strokeLinecap="round"
                                  pathLength={100}
                                  strokeDasharray="100"
                                  strokeDashoffset={ringOffset}
                                  data-hero-ring={book.id}
                                  data-ring-offset={ringOffset}
                                />
                              </svg>
                              <span
                                data-hero-pct={book.id}
                                data-count-to={book.percent}
                                data-count-suffix="%"
                                className="absolute inset-0 flex items-center justify-center text-lg font-bold text-[var(--cream)] tabular-nums"
                              >
                                {book.percent}%
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() => setLoggingBook(book)}
                              className="min-h-[44px] px-5 rounded-[var(--radius-md)] bg-[var(--cream)] text-[var(--ink)] font-semibold text-sm border-0 cursor-pointer hover:opacity-90 whitespace-nowrap"
                            >
                              Catat progres
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {derived.readingBooks.length > 1 ? (
                  <p className="text-xs font-semibold text-[var(--ink-70)] text-center m-0 mt-3 tabular-nums">
                    {activeSlide + 1} dari {derived.readingBooks.length}
                  </p>
                ) : null}
              </div>
            )}
          </section>

          <div data-dash-block className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setAddBookOpen(true)}
              className="btn-secondary min-h-[48px] w-full"
            >
              <BookPlus size={20} strokeWidth={2} aria-hidden="true" />
              <span>Tambah buku</span>
            </button>
            <button
              type="button"
              onClick={() => setAddNoteOpen(true)}
              disabled={books.length === 0}
              title={
                books.length === 0
                  ? 'Tambahkan buku terlebih dahulu sebelum menulis catatan'
                  : undefined
              }
              className="btn-secondary min-h-[48px] w-full"
            >
              <NotebookPen size={20} strokeWidth={2} aria-hidden="true" />
              <span>Tulis catatan</span>
            </button>
          </div>

          <section aria-labelledby="weekly-heading" data-dash-block>
            <div className="flex items-baseline justify-between gap-2 mb-3">
              <h2
                id="weekly-heading"
                className="font-serif text-lg font-bold text-[var(--ink)] m-0"
              >
                Minggu ini
              </h2>
              <span
                data-week-total
                data-count-to={derived.weekly.totalPages}
                data-count-suffix=" hal."
                className="text-sm font-semibold text-[var(--ink-70)] tabular-nums"
              >
                {derived.weekly.totalPages} hal.
              </span>
            </div>

            <div className="surface-card p-5">
              <div
                role="img"
                aria-label={`Grafik membaca minggu ini, total ${derived.weekly.totalPages} halaman: ${derived.weekly.days
                  .map(
                    (d) =>
                      `${d.fullLabel} ${
                        d.pages > 0
                          ? `${d.pages} halaman`
                          : d.hasLog
                            ? 'tercatat tanpa hitungan halaman'
                            : '0 halaman'
                      }`
                  )
                  .join(', ')}`}
                className="grid grid-cols-7 gap-2 items-end h-36 pt-4"
              >
                {derived.weekly.days.map((day) => {
                  const barHeight =
                    day.pages > 0
                      ? Math.max(
                          14,
                          Math.round(
                            (day.pages / derived.weekly.maxPages) * 86
                          )
                        )
                      : day.hasLog
                        ? 8
                        : 2;

                  const isActiveDay = day.pages > 0 || day.hasLog;

                  return (
                    <div
                      key={day.date}
                      className="flex flex-col items-center justify-end h-full gap-2"
                    >
                      <span className="text-[11px] font-semibold text-[var(--ink-70)] tabular-nums leading-none">
                        {day.pages}
                      </span>

                      <div className="w-full flex items-end justify-center h-[88px]">
                        <div
                          data-week-bar={isActiveDay ? 'true' : undefined}
                          style={{ height: `${barHeight}px` }}
                          className={`w-full max-w-[28px] rounded-t-[4px] ${
                            isActiveDay
                              ? 'bg-[var(--terracotta)]'
                              : 'bg-[var(--beige)]'
                          }`}
                        />
                      </div>

                      <span
                        className={`text-xs font-semibold pb-1 leading-none ${
                          day.isToday
                            ? 'text-[var(--ink)] border-b-2 border-[var(--ink)]'
                            : 'text-[var(--ink-70)]'
                        }`}
                      >
                        {day.shortLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        </div>

        {/* Kolom sempit */}
        <div className="md:col-span-5 space-y-8 lg:space-y-10 min-w-0">
          <section aria-labelledby="summary-heading" data-dash-block>
            <h2
              id="summary-heading"
              className="font-serif text-lg font-bold text-[var(--ink)] m-0 mb-3"
            >
              Ringkasan
            </h2>

            <div className="grid grid-cols-1 min-[360px]:grid-cols-2 md:grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-5">
              <div className="surface-card p-4 sm:p-5 space-y-3">
                <span className="block text-xs font-semibold text-[var(--ink-70)]">
                  Target tahun ini
                </span>

                {derived.goalSummary.target !== null ? (
                  <>
                    <div className="text-2xl font-bold text-[var(--terracotta)] tabular-nums leading-tight">
                      <span data-count-to={derived.goalSummary.finishedThisYear}>
                        {derived.goalSummary.finishedThisYear}
                      </span>{' '}
                      dari {derived.goalSummary.target} buku
                    </div>
                    <div className="w-full h-2 rounded-[var(--radius-full)] bg-[var(--beige)] overflow-hidden">
                      <div
                        data-goal-bar
                        className="h-full bg-[var(--ink)]"
                        style={{
                          width: `${derived.goalSummary.percent ?? 0}%`,
                        }}
                      />
                    </div>
                    <p className="text-xs font-semibold text-[var(--ink-70)] m-0">
                      {derived.goalSummary.statusLabel}
                    </p>
                  </>
                ) : (
                  <>
                    <div className="text-2xl font-bold text-[var(--terracotta)] tabular-nums leading-tight">
                      <span data-count-to={derived.goalSummary.finishedThisYear}>
                        {derived.goalSummary.finishedThisYear}
                      </span>{' '}
                      buku
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('/profile')}
                      className="min-h-[44px] inline-flex items-center text-xs font-semibold text-[var(--ink)] underline bg-transparent border-0 p-0 cursor-pointer"
                    >
                      Atur target
                    </button>
                  </>
                )}
              </div>

              <div className="surface-card p-4 sm:p-5 space-y-2">
                <span className="block text-xs font-semibold text-[var(--ink-70)]">
                  Streak
                </span>
                <div className="text-2xl font-bold text-[var(--terracotta)] tabular-nums leading-tight">
                  <span
                    data-streak-num
                    data-count-to={derived.streak.currentStreak}
                  >
                    {derived.streak.currentStreak}
                  </span>{' '}
                  hari
                </div>
                <p className="text-xs font-semibold text-[var(--ink)] m-0">
                  {derived.streakLabel}
                </p>
                <p className="text-xs text-[var(--ink-70)] m-0 tabular-nums">
                  Rekor terpanjang: {derived.streak.longestStreak} hari
                </p>
              </div>
            </div>
          </section>

          {derived.quoteOfDay ? (
            <section aria-labelledby="quote-day-heading" data-dash-block>
              <h2
                id="quote-day-heading"
                className="font-serif text-lg font-bold text-[var(--ink)] m-0 mb-3"
              >
                Kutipan hari ini
              </h2>
              <button
                type="button"
                onClick={() =>
                  navigate(
                    `/book/${encodeURIComponent(
                      derived.quoteOfDay!.bookId
                    )}?tab=notes`
                  )
                }
                className="surface-card p-5 text-left w-full cursor-pointer hover:border-[var(--ink-50)] transition-colors space-y-3"
              >
                <blockquote className="font-serif text-base text-[var(--ink)] m-0 leading-relaxed line-clamp-4 border-l-2 border-[var(--terracotta)] pl-3 italic">
                  {derived.quoteOfDay.text}
                </blockquote>
                <p className="text-xs font-semibold text-[var(--ink-70)] m-0 truncate">
                  {derived.quoteBook?.title ?? 'Buku'}
                  {derived.quoteOfDay.page != null
                    ? `, hal. ${derived.quoteOfDay.page}`
                    : ''}
                </p>
              </button>
            </section>
          ) : null}
        </div>
      </div>

      {derived.wantBooks.length > 0 ? (
        <section aria-labelledby="want-queue-heading" data-dash-block>
          <div className="flex items-center justify-between gap-3 mb-3">
            <h2
              id="want-queue-heading"
              className="font-serif text-lg font-bold text-[var(--ink)] m-0"
            >
              Antrean baca
            </h2>
            <button
              type="button"
              onClick={() => navigate('/books?status=want')}
              className="min-h-[44px] inline-flex items-center px-1 text-sm font-semibold text-[var(--ink)] underline bg-transparent border-0 cursor-pointer"
            >
              Lihat semua
            </button>
          </div>

          <div className="bleed-row flex gap-4 overflow-x-auto snap-x snap-mandatory no-scrollbar py-2">
            {derived.wantBooks.map((book) => (
              <button
                key={book.id}
                type="button"
                onClick={() => navigate(`/book/${encodeURIComponent(book.id)}`)}
                className="w-28 sm:w-32 shrink-0 snap-start text-left bg-transparent border-0 p-0 cursor-pointer rounded-[var(--radius-sm)]"
              >
                <CoverImage
                  bookId={book.id}
                  title={book.title}
                  className="w-full aspect-[2/3]"
                />
                <span className="block font-serif text-xs font-bold text-[var(--ink)] mt-2 line-clamp-2 leading-snug">
                  {book.title}
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {derived.readBooks.length > 0 ? (
        <section aria-labelledby="recent-read-heading" data-dash-block>
          <div className="flex items-center justify-between gap-3 mb-3">
            <h2
              id="recent-read-heading"
              className="font-serif text-lg font-bold text-[var(--ink)] m-0"
            >
              Terakhir selesai
            </h2>
            <button
              type="button"
              onClick={() => navigate('/books?status=read')}
              className="min-h-[44px] inline-flex items-center px-1 text-sm font-semibold text-[var(--ink)] underline bg-transparent border-0 cursor-pointer"
            >
              Lihat semua
            </button>
          </div>

          <div className="bleed-row flex gap-4 overflow-x-auto snap-x snap-mandatory no-scrollbar py-2">
            {derived.readBooks.map((book) => (
              <button
                key={book.id}
                type="button"
                onClick={() => navigate(`/book/${encodeURIComponent(book.id)}`)}
                className="w-28 sm:w-32 shrink-0 snap-start text-left bg-transparent border-0 p-0 cursor-pointer rounded-[var(--radius-sm)]"
              >
                <CoverImage
                  bookId={book.id}
                  title={book.title}
                  className="w-full aspect-[2/3]"
                />
                <span className="block font-serif text-xs font-bold text-[var(--ink)] mt-2 line-clamp-2 leading-snug">
                  {book.title}
                </span>
                {book.rating ? (
                  <span className="block text-xs font-semibold text-[var(--ink-70)] mt-1 tabular-nums">
                    {book.rating} dari 5
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {derived.recentActivity.length > 0 ? (
        <section aria-labelledby="recent-activity-heading" data-dash-block>
          <h2
            id="recent-activity-heading"
            className="font-serif text-lg font-bold text-[var(--ink)] m-0 mb-3"
          >
            Aktivitas terbaru
          </h2>

          <div className="surface-card divide-y divide-[var(--beige)] overflow-hidden">
            {derived.recentActivity.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  navigate(
                    item.kind === 'progress'
                      ? `/book/${encodeURIComponent(item.bookId)}`
                      : `/book/${encodeURIComponent(item.bookId)}?tab=notes`
                  )
                }
                className="w-full text-left p-4 flex items-start justify-between gap-4 bg-transparent border-0 cursor-pointer hover:bg-[var(--beige)]/40 transition-colors"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="font-serif text-sm font-bold text-[var(--ink)] m-0 truncate">
                    {item.bookTitle}
                  </p>
                  <p className="text-xs font-semibold text-[var(--ink-70)] m-0 tabular-nums">
                    {item.summary}
                  </p>
                  {item.detail ? (
                    <p className="text-xs text-[var(--ink-70)] m-0 line-clamp-1">
                      {item.detail}
                    </p>
                  ) : null}
                </div>
                <span className="text-xs font-semibold text-[var(--ink-70)] shrink-0 whitespace-nowrap">
                  {item.relativeDate}
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <BookFormModal
        open={addBookOpen}
        book={null}
        onClose={() => setAddBookOpen(false)}
        onSaved={() => {
          setAddBookOpen(false);
          void loadDashboard(true);
        }}
      />

      <NoteFormModal
        open={addNoteOpen}
        books={books}
        onClose={() => setAddNoteOpen(false)}
        onSaved={() => {
          setAddNoteOpen(false);
          void loadDashboard(true);
        }}
      />

      {loggingBook ? (
        <ProgressLogModal
          open={Boolean(loggingBook)}
          book={loggingBook}
          existingLogs={derived.logsByBook.get(loggingBook.id) ?? []}
          onClose={() => setLoggingBook(null)}
          onSaved={(outcome) => {
            pendingDeltaRef.current = {
              bookId: loggingBook.id,
              percent: loggingBook.percent,
              weeklyTotal: derived.weekly.totalPages,
              streak: derived.streak.currentStreak,
              finished: derived.goalSummary.finishedThisYear,
            };
            setLoggingBook(null);
            if (outcome.suggestMarkRead) {
              setMarkReadOffer({
                book: outcome.book,
                finishedAt: outcome.suggestedFinishedAt ?? today(),
              });
            }
            void loadDashboard(true).then(() => {
              setDeltaSeq((s) => s + 1);
            });
          }}
        />
      ) : null}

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
          void putBook(updated).then(() => void loadDashboard(true));
        }}
        onCancel={() => setMarkReadOffer(null)}
      />
    </section>
  );
}
