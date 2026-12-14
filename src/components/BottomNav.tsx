import { BarChart3, BookOpen, NotebookPen, User } from 'lucide-react';
import { navigate, type AppRoute } from '../utils/router';

interface BottomNavProps {
  currentRoute: AppRoute;
}

interface NavItem {
  id: 'books' | 'journal' | 'stats' | 'profile';
  label: string;
  path: string;
  Icon: typeof BookOpen;
}

const NAV_ITEMS: readonly NavItem[] = [
  { id: 'books', label: 'Buku', path: '/', Icon: BookOpen },
  { id: 'journal', label: 'Jurnal', path: '/journal', Icon: NotebookPen },
  { id: 'stats', label: 'Statistik', path: '/stats', Icon: BarChart3 },
  { id: 'profile', label: 'Profil', path: '/profile', Icon: User },
];

export function BottomNav({ currentRoute }: BottomNavProps) {
  const activeId =
    currentRoute.name === 'book-detail' ? 'books' : currentRoute.name;

  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed bottom-0 inset-x-0 z-40 bg-[var(--surface-card)] border-t border-[var(--border-subtle)] md:top-0 md:bottom-0 md:right-auto md:w-[var(--rail-width)] md:border-t-0 md:border-r md:flex md:flex-col md:p-4"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="hidden md:flex items-center gap-2.5 px-2 pb-5 mb-3 border-b border-[var(--border-subtle)]">
        <img
          src="/icons/icon-192.png"
          alt=""
          width={32}
          height={32}
          className="rounded-md shrink-0"
        />
        <span className="text-lg font-bold tracking-tight text-[var(--ink-primary)]">
          bookqu
        </span>
      </div>

      <ul className="grid grid-cols-4 h-[var(--nav-height)] md:h-auto md:flex md:flex-col md:gap-1.5 list-none m-0 p-0">
        {NAV_ITEMS.map(({ id, label, path, Icon }) => {
          const isActive = activeId === id;
          return (
            <li key={id} className="flex">
              <button
                type="button"
                onClick={() => navigate(path)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full min-h-[44px] flex flex-col md:flex-row items-center justify-center md:justify-start gap-1 md:gap-3 px-2 md:px-3.5 py-1.5 md:py-2.5 text-xs md:text-sm font-semibold cursor-pointer border-0 md:rounded-[var(--radius-md)] transition-colors ${
                  isActive
                    ? 'bg-[var(--status-reading)] text-[var(--ink-primary)]'
                    : 'bg-transparent text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Icon size={20} strokeWidth={isActive ? 2.25 : 1.85} aria-hidden="true" />
                <span>{label}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
