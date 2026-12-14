import type { BookStatus } from '../types';
import { STATUS_LABELS } from '../utils/bookHelpers';

interface StatusBadgeProps {
  status: BookStatus;
  className?: string;
}

const STATUS_BG_CLASS: Record<BookStatus, string> = {
  want: 'bg-[var(--status-want)]',
  reading: 'bg-[var(--status-reading)]',
  paused: 'bg-[var(--status-paused)]',
  read: 'bg-[var(--status-read)]',
};

export function StatusBadge({ status, className = '' }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-[var(--radius-sm)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--ink-primary)] leading-snug ${STATUS_BG_CLASS[status]} ${className}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}
