import { useEffect, useState } from 'react';

export type AppRoute =
  | { name: 'books' }
  | { name: 'book-detail'; bookId: string }
  | { name: 'journal' }
  | { name: 'stats' }
  | { name: 'profile' };

export function parseHashRoute(rawHash: string): AppRoute {
  const path = rawHash.replace(/^#/, '') || '/';
  if (path === '/journal') return { name: 'journal' };
  if (path === '/stats') return { name: 'stats' };
  if (path === '/profile') return { name: 'profile' };
  if (path.startsWith('/book/')) {
    const bookId = decodeURIComponent(path.slice('/book/'.length)).trim();
    if (bookId) return { name: 'book-detail', bookId };
  }
  return { name: 'books' };
}

export function navigate(path: string): void {
  const normalized = path.startsWith('#') ? path : `#${path.startsWith('/') ? path : `/${path}`}`;
  if (window.location.hash !== normalized) {
    window.location.hash = normalized;
  }
}

export function useHashRoute(): AppRoute {
  const [route, setRoute] = useState<AppRoute>(() =>
    parseHashRoute(window.location.hash)
  );

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute(window.location.hash));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  return route;
}
