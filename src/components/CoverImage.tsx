import { useEffect, useState } from 'react';
import { getCover } from '../db/indexedDB';
import { getCoverPaletteColor, getTitleInitials } from '../utils/bookHelpers';
import {
  createManagedObjectUrl,
  revokeManagedObjectUrl,
} from '../utils/imageHelpers';

interface CoverImageProps {
  bookId: string;
  title: string;
  blob?: Blob | null;
  refreshKey?: string | number;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function CoverImage({
  bookId,
  title,
  blob,
  refreshKey,
  className = '',
  size = 'md',
}: CoverImageProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let createdUrl: string | null = null;

    async function load() {
      let targetBlob = blob ?? null;
      if (blob === undefined) {
        try {
          targetBlob = await getCover(bookId);
        } catch {
          targetBlob = null;
        }
      }

      if (cancelled || !targetBlob) {
        setObjectUrl(null);
        return;
      }

      createdUrl = createManagedObjectUrl(targetBlob);
      setObjectUrl(createdUrl);
    }

    void load();

    return () => {
      cancelled = true;
      if (createdUrl) {
        revokeManagedObjectUrl(createdUrl);
      }
    };
  }, [bookId, blob, refreshKey]);

  if (objectUrl) {
    return (
      <img
        src={objectUrl}
        alt={`Sampul ${title}`}
        loading="lazy"
        className={`object-cover bg-[var(--surface-subtle)] border border-[var(--border-subtle)] rounded-[var(--radius-sm)] ${className}`}
      />
    );
  }

  const bgColor = getCoverPaletteColor(title);
  const initials = getTitleInitials(title);
  const initialSizeClass =
    size === 'sm' ? 'text-xs' : size === 'lg' ? 'text-2xl' : 'text-lg';

  return (
    <div
      aria-label={`Sampul ${title} tanpa gambar`}
      style={{ backgroundColor: bgColor }}
      className={`flex flex-col items-center justify-center p-2 text-center border border-[var(--border-strong)] rounded-[var(--radius-sm)] text-[var(--ink-primary)] select-none overflow-hidden ${className}`}
    >
      <span className={`font-bold tracking-tight leading-none ${initialSizeClass}`}>
        {initials}
      </span>
      {size !== 'sm' ? (
        <span className="mt-1.5 text-[11px] font-medium leading-tight line-clamp-2 break-words opacity-85">
          {title || 'Tanpa Judul'}
        </span>
      ) : null}
    </div>
  );
}
