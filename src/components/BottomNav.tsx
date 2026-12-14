import { BarChart3, BookOpen, Home, NotebookPen, User } from 'lucide-react';
import { useProfile } from '../utils/profileStore';
import { navigate, type AppRoute } from '../utils/router';
import { Avatar } from './Avatar';

interface BottomNavProps {
  currentRoute: AppRoute;
}

interface NavItem {
  id: 'dashboard' | 'books' | 'journal' | 'stats' | 'profile';
  label: string;
  path: string;
  Icon: typeof BookOpen;
}

const NAV_ITEMS: readonly NavItem[] = [
  { id: 'dashboard', label: 'Beranda', path: '/', Icon: Home },
  { id: 'books', label: 'Buku', path: '/books', Icon: BookOpen },
  { id: 'journal', label: 'Jurnal', path: '/journal', Icon: NotebookPen },
  { id: 'stats', label: 'Statistik', path: '/stats', Icon: BarChart3 },
  { id: 'profile', label: 'Profil', path: '/profile', Icon: User },
];

export function BottomNav({ currentRoute }: BottomNavProps) {
  const { profile, avatarUrl } = useProfile();
  const activeId =
    currentRoute.name === 'book-detail' ? 'books' : currentRoute.name;

  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed bottom-0 inset-x-0 z-40 bg-[var(--cream)] border-t border-[var(--beige)] md:top-0 md:bottom-0 md:right-auto md:w-[var(--rail-width)] md:border-t-0 md:border-r md:flex md:flex-col md:p-5"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="hidden md:flex items-center px-2 pb-5 mb-4 border-b border-[var(--beige)]">
        <span className="font-serif text-xl font-bold tracking-tight text-[var(--ink)]">
          Follion
        </span>
      </div>

      <ul className="grid grid-cols-5 h-[var(--nav-height)] md:h-auto md:flex md:flex-col md:gap-1.5 list-none m-0 p-0">
        {NAV_ITEMS.map(({ id, label, path, Icon }) => {
          const isActive = activeId === id;
          const showMobileAvatar = id === 'profile' && Boolean(avatarUrl);
          return (
            <li key={id} className="flex">
              <button
                type="button"
                onClick={() => navigate(path)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative w-full min-h-[44px] flex flex-col md:flex-row items-center justify-center md:justify-start gap-1 md:gap-3 px-1 sm:px-2 md:px-4 py-1 md:py-3 text-[11px] sm:text-xs md:text-sm font-semibold cursor-pointer border-0 md:rounded-[var(--radius-md)] transition-colors ${
                  isActive
                    ? 'bg-transparent md:bg-[var(--beige)] text-[var(--ink)]'
                    : 'bg-transparent text-[var(--ink-70)] hover:bg-[var(--beige)]/60 hover:text-[var(--ink)]'
                }`}
              >
                {isActive ? (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 inset-x-3 h-[3px] bg-[var(--terracotta)] md:top-2 md:bottom-2 md:left-0 md:right-auto md:w-[3px] md:h-auto rounded-full"
                  />
                ) : null}

                {showMobileAvatar ? (
                  <>
                    <Avatar
                      name={profile?.name}
                      avatarUrl={avatarUrl}
                      size={24}
                      className="md:hidden"
                    />
                    <Icon
                      size={20}
                      strokeWidth={isActive ? 2.2 : 1.75}
                      className="hidden md:block shrink-0"
                      aria-hidden="true"
                    />
                  </>
                ) : (
                  <Icon
                    size={24}
                    strokeWidth={isActive ? 2.2 : 1.75}
                    className="md:w-5 md:h-5 shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span className="truncate max-w-full">{label}</span>
              </button>
            </li>
          );
        })}
      </ul>

      {profile ? (
        <div className="hidden md:block mt-auto pt-4 border-t border-[var(--beige)]">
          <button
            type="button"
            onClick={() => navigate('/profile')}
            className="w-full min-h-[48px] flex items-center gap-3 px-2 py-2 rounded-[var(--radius-md)] bg-transparent hover:bg-[var(--beige)]/60 border-0 cursor-pointer text-left transition-colors"
          >
            <Avatar name={profile.name} avatarUrl={avatarUrl} size={40} />
            <div className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-[var(--ink)] truncate">
                {profile.name}
              </span>
              <span className="block text-xs text-[var(--ink-70)]">
                Profil lokal
              </span>
            </div>
          </button>
        </div>
      ) : null}
    </nav>
  );
}
