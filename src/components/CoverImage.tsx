import { useEffect, useState } from 'react';
import { getCover } from '../db/indexedDB';
import {
  createManagedObjectUrl,
  revokeManagedObjectUrl,
} from '../utils/imageHelpers';

interface CoverImageProps {
  bookId: string;
  title: string;
  blob?: Blob | null;
  className?: string;
}

export function CoverImage({
  bookId,
  title,
  blob,
  className = '',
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
  }, [bookId, blob]);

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

  return (
    <div
      aria-label={`Sampul ${title} belum tersedia`}
      className={`flex items-center justify-center p-2 text-center bg-[var(--surface-subtle)] border border-[var(--border-subtle)] rounded-[var(--radius-sm)] text-[var(--ink-secondary)] font-semibold text-xs leading-tight select-none overflow-hidden ${className}`}
    >
      <span className="line-clamp-3 break-words">{title || 'Tanpa Judul'}</span>
    </div>
  );
}
