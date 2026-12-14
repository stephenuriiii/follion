import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import type { Book, BookStatus, ProgressLog, YearlyGoal } from '../types';
import {
  DatabaseError,
  getAllBooks,
  getAllProgressLogs,
  getYearlyGoal,
} from '../db/indexedDB';
import { aggregatePagesReadByDate, STATUS_LABELS } from '../utils/bookHelpers';
import { daysAgo, formatDateId, today } from '../utils/dateHelpers';
import { navigate } from '../utils/router';
import { calculateReadingStreak } from '../utils/streakLogic';

const STATUS_ITEMS: readonly { status: BookStatus; colorVar: string }[] = [
  { status: 'want', colorVar: 'var(--status-want)' },
  { status: 'reading', colorVar: 'var(--status-reading)' },
  { status: 'paused', colorVar: 'var(--status-paused)' },
  { status: 'read', colorVar: 'var(--status-read)' },
];

export function StatsScreen() {
  const containerRef = useRef<HTMLElement | null>(null);
  const [books, setBooks] = useState<Book[]>([]);
  const [logs, setLogs] = useState<ProgressLog[]>([]);
  const [yearlyGoal, setYearlyGoal] = useState<YearlyGoal | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadStats = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [allBooks, allLogs, goal] = await Promise.all([
        getAllBooks(),
        getAllProgressLogs(),
        getYearlyGoal(),
      ]);
      setBooks(allBooks);
      setLogs(allLogs);
      setYearlyGoal(goal ?? null);
    } catch (err) {
      if (err instanceof DatabaseError) {
        setErrorMsg(err.userMessage);
      } else {
        setErrorMsg('Gagal memuat statistik.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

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

  const summary = useMemo(() => {
    const todayDate = today();
    const currentYear = Number(todayDate.slice(0, 4));
    const yearPrefix = `${currentYear}-`;

    const finishedThisYear = books.filter((b) => {
      if (b.status !== 'read') return false;
      if (b.finishedAt) return b.finishedAt.startsWith(yearPrefix);
      return b.updatedAt.startsWith(yearPrefix);
    }).length;

    const activeGoalTarget =
      yearlyGoal && yearlyGoal.year === currentYear ? yearlyGoal.target : null;

    const goalPercent =
      activeGoalTarget && activeGoalTarget > 0
        ? Math.min(100, Math.round((finishedThisYear / activeGoalTarget) * 100))
        : null;

    const pagesByDate = aggregatePagesReadByDate(logs);
    let pagesLast30 = 0;
    for (let i = 0; i < 30; i += 1) {
      const d = daysAgo(i, todayDate);
      pagesLast30 += pagesByDate[d] ?? 0;
    }

    const streak = calculateReadingStreak(logs, todayDate);

    const statusCounts: Record<BookStatus, number> = {
      want: 0,
      reading: 0,
      paused: 0,
      read: 0,
    };
    for (const b of books) {
      statusCounts[b.status] += 1;
    }

    // 12 minggu terakhir (masing-masing 7 hari lokal, berakhir hari ini)
    const weeklyBars: Array<{
      index: number;
      startDate: string;
      endDate: string;
      label: string;
      pages: number;
    }> = [];

    for (let w = 11; w >= 0; w -= 1) {
      const endOffset = w * 7;
      const startOffset = endOffset + 6;
      const startDate = daysAgo(startOffset, todayDate);
      const endDate = daysAgo(endOffset, todayDate);
      let pages = 0;
      for (let d = endOffset; d <= startOffset; d += 1) {
        const ymd = daysAgo(d, todayDate);
        pages += pagesByDate[ymd] ?? 0;
      }
      const shortParts = startDate.split('-');
      const shortLabel = `${shortParts[2]}/${shortParts[1]}`;
      weeklyBars.push({
        index: 12 - w,
        startDate,
        endDate,
        label: shortLabel,
        pages,
      });
    }

    const maxWeeklyPages = Math.max(1, ...weeklyBars.map((b) => b.pages));

    return {
      currentYear,
      finishedThisYear,
      activeGoalTarget,
      goalPercent,
      pagesLast30,
      streak,
      statusCounts,
      weeklyBars,
      maxWeeklyPages,
    };
  }, [books, logs, yearlyGoal]);

  return (
    <section ref={containerRef} className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)] m-0">
          Statistik
        </h1>
        <p className="text-sm text-[var(--ink-secondary)] m-0 mt-0.5">
          Ringkasan aktivitas membaca berdasarkan catatan lokalmu.
        </p>
      </header>

      {errorMsg ? (
        <p
          role="alert"
          className="text-sm px-4 py-3 rounded-[var(--radius-md)] bg-[var(--danger-bg)] text-[var(--danger-ink)] border border-[var(--danger-border)] m-0"
        >
          {errorMsg}
        </p>
      ) : null}

      {loading ? (
        <p className="text-sm text-[var(--ink-secondary)] py-4 m-0">
          Menghitung statistik...
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="surface-card p-4 space-y-2">
              <span className="text-xs font-semibold text-[var(--ink-muted)]">
                Selesai tahun {summary.currentYear}
              </span>
              <div className="text-2xl font-bold text-[var(--ink-primary)]">
                {summary.activeGoalTarget !== null
                  ? `${summary.finishedThisYear} / ${summary.activeGoalTarget} buku`
                  : `${summary.finishedThisYear} buku`}
              </div>
              {summary.goalPercent !== null ? (
                <div className="space-y-1">
                  <div className="w-full h-2 rounded-[var(--radius-full)] bg-[var(--surface-subtle)] border border-[var(--border-subtle)] overflow-hidden">
                    <div
                      className="h-full bg-[var(--ink-primary)]"
                      style={{ width: `${summary.goalPercent}%` }}
                    />
                  </div>
                  <span className="block text-xs font-semibold text-[var(--ink-secondary)]">
                    {summary.goalPercent}% dari target tahunan
                  </span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate('/profile')}
                  className="text-xs font-semibold text-[var(--ink-primary)] underline bg-transparent border-0 p-0 cursor-pointer"
                >
                  Atur target tahunan di Profil
                </button>
              )}
            </div>

            <div className="surface-card p-4 space-y-1.5">
              <span className="text-xs font-semibold text-[var(--ink-muted)]">
                Halaman 30 hari terakhir
              </span>
              <div className="text-2xl font-bold text-[var(--ink-primary)]">
                {summary.pagesLast30.toLocaleString('id-ID')} hal.
              </div>
              <p className="text-xs text-[var(--ink-secondary)] m-0">
                Rata-rata {(summary.pagesLast30 / 30).toFixed(1)} halaman per hari
              </p>
            </div>

            <div className="surface-card p-4 space-y-1.5">
              <span className="text-xs font-semibold text-[var(--ink-muted)]">
                Streak membaca
              </span>
              <div className="text-2xl font-bold text-[var(--ink-primary)]">
                {summary.streak.currentStreak} hari
              </div>
              <p className="text-xs text-[var(--ink-secondary)] m-0">
                Rekor terpanjang: {summary.streak.longestStreak} hari ({summary.streak.totalActiveDays} hari aktif)
              </p>
            </div>
          </div>

          <div className="surface-card p-5 space-y-3">
            <h2 className="text-base font-bold text-[var(--ink-primary)] m-0">
              Jumlah Buku per Status
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {STATUS_ITEMS.map(({ status, colorVar }) => (
                <div
                  key={status}
                  style={{ backgroundColor: colorVar }}
                  className="p-3.5 rounded-[var(--radius-md)] border border-[var(--border-strong)] space-y-1"
                >
                  <span className="block text-xs font-semibold text-[var(--ink-primary)]">
                    {STATUS_LABELS[status]}
                  </span>
                  <span className="block text-xl font-bold text-[var(--ink-primary)]">
                    {summary.statusCounts[status]}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="surface-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[var(--ink-primary)] m-0">
                Halaman Dibaca per Minggu (12 Minggu Terakhir)
              </h2>
              <span className="text-xs text-[var(--ink-secondary)]">
                Label angka ditampilkan di setiap batang
              </span>
            </div>

            <div className="overflow-x-auto">
              <svg
                role="img"
                aria-label="Grafik batang halaman dibaca selama 12 minggu terakhir"
                viewBox="0 0 600 220"
                className="w-full min-w-[480px] h-auto block"
              >
                <line
                  x1="16"
                  y1="180"
                  x2="584"
                  y2="180"
                  stroke="var(--border-strong)"
                  strokeWidth="1"
                />

                {summary.weeklyBars.map((bar, idx) => {
                  const slotWidth = 568 / 12;
                  const barWidth = 30;
                  const x = 16 + idx * slotWidth + (slotWidth - barWidth) / 2;
                  const maxH = 136;
                  const h =
                    bar.pages > 0
                      ? Math.max(6, Math.round((bar.pages / summary.maxWeeklyPages) * maxH))
                      : 2;
                  const y = 180 - h;
                  const fill =
                    idx === summary.weeklyBars.length - 1
                      ? 'var(--accent-primary)'
                      : 'var(--status-reading)';

                  return (
                    <g key={bar.startDate}>
                      <title>
                        {`${formatDateId(bar.startDate)} - ${formatDateId(
                          bar.endDate
                        )}: ${bar.pages} halaman`}
                      </title>
                      <rect
                        x={x}
                        y={y}
                        width={barWidth}
                        height={h}
                        rx="4"
                        fill={fill}
                        stroke="var(--ink-primary)"
                        strokeWidth="1"
                      />
                      <text
                        x={x + barWidth / 2}
                        y={y - 6}
                        textAnchor="middle"
                        fill="var(--ink-primary)"
                        fontSize="11"
                        fontWeight="600"
                      >
                        {bar.pages}
                      </text>
                      <text
                        x={x + barWidth / 2}
                        y="200"
                        textAnchor="middle"
                        fill="var(--ink-secondary)"
                        fontSize="10"
                      >
                        {bar.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
