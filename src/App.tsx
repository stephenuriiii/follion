import { Suspense, lazy, useEffect, useState } from 'react';
import {
  DatabaseError,
  getAvatar,
  getProfile,
  migrateLegacyLocalStorageOnce,
  openDatabase,
} from './db/indexedDB';
import { hydrateProfileStore, setStoredProfile, useProfile } from './utils/profileStore';
import { navigate, useHashRoute } from './utils/router';
import {
  applyWaitingServiceWorker,
  getWaitingServiceWorker,
  subscribeSwUpdate,
} from './utils/pwa';
import { Splash } from './components/Splash';
import { Onboarding } from './components/Onboarding';
import { BottomNav } from './components/BottomNav';

const DashboardScreen = lazy(() =>
  import('./components/DashboardScreen').then((m) => ({
    default: m.DashboardScreen,
  }))
);
const LibraryScreen = lazy(() =>
  import('./components/LibraryScreen').then((m) => ({
    default: m.LibraryScreen,
  }))
);
const BookDetailScreen = lazy(() =>
  import('./components/BookDetailScreen').then((m) => ({
    default: m.BookDetailScreen,
  }))
);
const JournalScreen = lazy(() =>
  import('./components/JournalScreen').then((m) => ({
    default: m.JournalScreen,
  }))
);
const StatsScreen = lazy(() =>
  import('./components/StatsScreen').then((m) => ({
    default: m.StatsScreen,
  }))
);
const ProfileScreen = lazy(() =>
  import('./components/ProfileScreen').then((m) => ({
    default: m.ProfileScreen,
  }))
);

function isUserEditingForm(): boolean {
  const active = document.activeElement;
  if (!active) return false;
  const tag = active.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return (active as HTMLElement).isContentEditable;
}

export function App() {
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);
  const { profile } = useProfile();
  const [hasSwUpdate, setHasSwUpdate] = useState(
    () => getWaitingServiceWorker() !== null
  );
  const [updateNotice, setUpdateNotice] = useState<string | null>(null);

  const route = useHashRoute();

  async function bootstrap() {
    setLoading(true);
    setDbError(null);
    try {
      await openDatabase();
      await migrateLegacyLocalStorageOnce();
      const [loadedProfile, loadedAvatar] = await Promise.all([
        getProfile(),
        getAvatar(),
      ]);
      hydrateProfileStore(loadedProfile ?? null, loadedAvatar ?? null);

      if (loadedProfile?.onboarded) {
        await import('./components/DashboardScreen');
      }
    } catch (err) {
      if (err instanceof DatabaseError) {
        setDbError(err.userMessage);
      } else {
        setDbError('Gagal membuka penyimpanan lokal Follion.');
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void bootstrap();
  }, []);

  useEffect(() => {
    return subscribeSwUpdate(() => {
      setHasSwUpdate(getWaitingServiceWorker() !== null);
    });
  }, []);

  useEffect(() => {
    if (!import.meta.env.PROD || !profile?.onboarded) return;
    const timer = window.setTimeout(() => {
      void import('./components/LibraryScreen');
      void import('./components/BookDetailScreen');
      void import('./components/JournalScreen');
      void import('./components/StatsScreen');
      void import('./components/ProfileScreen');
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [profile?.onboarded]);

  function handleApplyUpdate() {
    if (isUserEditingForm()) {
      setUpdateNotice(
        'Selesaikan pengisian formulir terlebih dahulu sebelum memuat ulang.'
      );
      return;
    }
    setUpdateNotice(null);
    applyWaitingServiceWorker();
  }

  if (dbError) {
    return (
      <>
        <Splash ready={true} />
        <main className="min-h-dvh flex items-center justify-center p-5 bg-[var(--cream)]">
          <div className="surface-card max-w-md w-full p-6 space-y-4">
            <h1 className="font-serif text-lg font-bold text-[var(--ink)] m-0">
              Penyimpanan Lokal Bermasalah
            </h1>
            <p className="text-sm text-[var(--ink-70)] m-0">{dbError}</p>
            <button
              type="button"
              onClick={() => void bootstrap()}
              className="btn-primary"
            >
              Coba Lagi
            </button>
          </div>
        </main>
      </>
    );
  }

  if (loading) {
    return <Splash ready={false} />;
  }

  if (!profile || !profile.onboarded) {
    return (
      <>
        <Splash ready={true} />
        <Onboarding
          onComplete={(saved) => {
            setStoredProfile(saved);
          }}
        />
      </>
    );
  }

  return (
    <>
      <Splash ready={true} />
      <div className="app-shell">
        <BottomNav currentRoute={route} />
        <main className="app-main">
          {hasSwUpdate ? (
            <div
              role="status"
              className="mb-4 alert-banner flex flex-wrap items-center justify-between gap-2.5"
            >
              <div className="text-sm text-[var(--ink)]">
                <strong>Versi baru tersedia.</strong>{' '}
                {updateNotice ?? 'Muat ulang saat siap untuk memakai pembaruan.'}
              </div>
              <button
                type="button"
                onClick={handleApplyUpdate}
                className="btn-outline btn-sm"
              >
                Muat Ulang
              </button>
            </div>
          ) : null}

          <Suspense
            fallback={
              <div className="py-8 text-sm text-[var(--ink-70)]">
                Memuat layar...
              </div>
            }
          >
            {route.name === 'dashboard' && <DashboardScreen profile={profile} />}
            {route.name === 'books' && (
              <LibraryScreen initialStatus={route.initialStatus} />
            )}
            {route.name === 'book-detail' && (
              <BookDetailScreen
                bookId={route.bookId}
                initialTab={route.initialTab}
              />
            )}
            {route.name === 'journal' && <JournalScreen />}
            {route.name === 'stats' && <StatsScreen />}
            {route.name === 'profile' && (
              <ProfileScreen
                profile={profile}
                onProfileUpdated={(next) => setStoredProfile(next)}
                onResetAll={() => {
                  navigate('/');
                }}
              />
            )}
          </Suspense>
        </main>
      </div>
    </>
  );
}

export default App;
