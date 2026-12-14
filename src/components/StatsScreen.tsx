import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import type { Book, BookStatus, ProgressLog, YearlyGoal } from '../types';
import {
  DatabaseError,
  getAllBooks,
  getAllProgressLogs,
  getYearlyGoal,
} from '../db/indexedDB';
import { computeStatsSummary, STATUS_LABELS } from '../utils/bookHelpers';
import { formatDateId, today } from '../utils/dateHelpers';
import { navigate } from '../utils/router';

const STATUS_ITEMS: readonly { status: BookStatus; cardClass: string }[] = [
  { status: 'want', cardClass: 'bg-[var(--beige)] text-[var(--ink)] border-transparent' },
  { status: 'reading', cardClass: 'bg-[var(--terracotta)] text-[var(--ink)] border-transparent' },
  { status: 'paused', cardClass: 'bg-transparent text-[var(--ink)] border-[var(--ink)]' },
  { status: 'read', cardClass: 'bg-[var(--ink)] text-[var(--cream)] border-[var(--ink)]' },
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

  const summary = useMemo(
    () => computeStatsSummary(books, logs, yearlyGoal, today()),
    [books, logs, yearlyGoal]
  );

  return (
    <section ref={containerRef} className="space-y-8 lg:space-y-10">
      <header>
        <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-[var(--ink)] m-0">
          Statistik
        </h1>
        <p className="text-sm text-[var(--ink-70)] m-0 mt-1">
          Ringkasan aktivitas membaca berdasarkan catatan lokalmu.
        </p>
      </header>

      {errorMsg ? (
        <p role="alert" className="alert-banner-terracotta m-0 font-semibold">
          {errorMsg}
        </p>
      ) : null}

      {loading ? (
        <p className="text-sm text-[var(--ink-70)] py-4 m-0">
          Menghitung statistik...
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 lg:gap-5">
            <div className="surface-card p-5 space-y-2">
              <span className="text-xs font-semibold text-[var(--ink-70)]">
                Selesai tahun {summary.goalSummary.year}
              </span>
              <div className="text-2xl font-bold text-[var(--terracotta)] tabular-nums">
                {summary.goalSummary.target !== null
                  ? `${summary.goalSummary.finishedThisYear} / ${summary.goalSummary.target} buku`
                  : `${summary.goalSummary.finishedThisYear} buku`}
              </div>
              {summary.goalSummary.percent !== null ? (
                <div className="space-y-1.5">
                  <div className="w-full h-2 rounded-[var(--radius-full)] bg-[var(--beige)] overflow-hidden">
                    <div
                      className="h-full bg-[var(--ink)]"
                      style={{ width: `${summary.goalSummary.percent}%` }}
                    />
                  </div>
                  <span className="block text-xs font-semibold text-[var(--ink-70)] tabular-nums">
                    {summary.goalSummary.percent}% dari target tahunan ({summary.goalSummary.statusLabel})
                  </span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate('/profile')}
                  className="min-h-[44px] inline-flex items-center text-xs font-semibold text-[var(--ink)] underline bg-transparent border-0 p-0 cursor-pointer"
                >
                  Atur target tahunan di Profil
                </button>
              )}
            </div>

            <div className="surface-card p-5 space-y-2">
              <span className="text-xs font-semibold text-[var(--ink-70)]">
                Halaman 30 hari terakhir
              </span>
              <div className="text-2xl font-bold text-[var(--ink)] tabular-nums">
                {summary.pagesLast30.toLocaleString('id-ID')} hal.
              </div>
              <p className="text-xs text-[var(--ink-70)] m-0 tabular-nums">
                Rata-rata {(summary.pagesLast30 / 30).toFixed(1)} halaman per hari
              </p>
            </div>

            <div className="surface-card p-5 space-y-2">
              <span className="text-xs font-semibold text-[var(--ink-70)]">
                Streak membaca
              </span>
              <div className="text-2xl font-bold text-[var(--terracotta)] tabular-nums">
                {summary.streak.currentStreak} hari
              </div>
              <p className="text-xs text-[var(--ink-70)] m-0 tabular-nums">
                Rekor terpanjang: {summary.streak.longestStreak} hari ({summary.streak.totalActiveDays} hari aktif)
              </p>
            </div>
          </div>

          <div className="surface-card p-5 sm:p-6 space-y-4">
            <h2 className="font-serif text-base font-bold text-[var(--ink)] m-0">
              Jumlah Buku per Status
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
              {STATUS_ITEMS.map(({ status, cardClass }) => (
                <div
                  key={status}
                  className={`p-4 rounded-[var(--radius-md)] border space-y-1 ${cardClass}`}
                >
                  <span className="block text-xs font-semibold">
                    {STATUS_LABELS[status]}
                  </span>
                  <span className="block text-2xl font-bold tabular-nums">
                    {summary.statusCounts[status]}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="surface-card p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif text-base font-bold text-[var(--ink)] m-0">
                Halaman Dibaca per Minggu (12 Minggu Terakhir)
              </h2>
              <span className="text-xs text-[var(--ink-70)]">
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
                  stroke="var(--ink-50)"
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
                      ? 'var(--ink)'
                      : 'var(--terracotta)';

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
                      />
                      <text
                        x={x + barWidth / 2}
                        y={y - 6}
                        textAnchor="middle"
                        fill="var(--ink)"
                        fontSize="11"
                        fontWeight="600"
                      >
                        {bar.pages}
                      </text>
                      <text
                        x={x + barWidth / 2}
                        y="200"
                        textAnchor="middle"
                        fill="var(--ink-70)"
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
