import { useId, useState, type ChangeEvent } from 'react';
import {
  compressAvatar,
  ImageValidationError,
} from '../utils/imageHelpers';
import { Avatar } from './Avatar';
import { ConfirmDialog } from './ConfirmDialog';

interface AvatarPickerProps {
  name?: string;
  avatarUrl: string | null;
  size?: 64 | 104;
  busy?: boolean;
  onSelectBlob: (blob: Blob) => Promise<void> | void;
  onRemove?: () => Promise<void> | void;
  confirmBeforeRemove?: boolean;
}

export function AvatarPicker({
  name,
  avatarUrl,
  size = 104,
  busy = false,
  onSelectBlob,
  onRemove,
  confirmBeforeRemove = true,
}: AvatarPickerProps) {
  const inputId = useId();
  const [processing, setProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const isDisabled = busy || processing;

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setProcessing(true);
    setErrorMsg(null);
    try {
      const blob = await compressAvatar(file);
      await onSelectBlob(blob);
    } catch (err) {
      if (err instanceof ImageValidationError) {
        setErrorMsg(err.message);
      } else if (err instanceof Error && err.message) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Gagal memproses foto profil.');
      }
    } finally {
      setProcessing(false);
    }
  }

  async function runRemove() {
    if (!onRemove) return;
    setProcessing(true);
    setErrorMsg(null);
    try {
      await onRemove();
      setConfirmOpen(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error && err.message
          ? err.message
          : 'Gagal menghapus foto profil.'
      );
      setConfirmOpen(false);
    } finally {
      setProcessing(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        <Avatar name={name} avatarUrl={avatarUrl} size={size} />

        <div className="flex flex-wrap items-center gap-2">
          <label
            htmlFor={inputId}
            className={`btn-secondary btn-sm ${
              isDisabled
                ? 'bg-[var(--beige)] text-[var(--ink-70)] pointer-events-none'
                : 'cursor-pointer'
            }`}
          >
            <span>
              {processing
                ? 'Memproses...'
                : avatarUrl
                  ? 'Ubah foto'
                  : 'Tambah foto'}
            </span>
          </label>
          <input
            id={inputId}
            type="file"
            accept="image/*"
            onChange={(e) => void handleFileChange(e)}
            disabled={isDisabled}
            className="sr-only"
          />

          {avatarUrl && onRemove ? (
            <button
              type="button"
              disabled={isDisabled}
              onClick={() => {
                if (confirmBeforeRemove) {
                  setConfirmOpen(true);
                } else {
                  void runRemove();
                }
              }}
              className="btn-outline btn-sm"
            >
              Hapus foto
            </button>
          ) : null}
        </div>
      </div>

      {errorMsg ? (
        <p role="alert" className="alert-banner-terracotta m-0 font-semibold">
          {errorMsg}
        </p>
      ) : null}

      {confirmBeforeRemove ? (
        <ConfirmDialog
          open={confirmOpen}
          title="Hapus Foto Profil"
          message="Hapus foto profil saat ini dan kembalikan ke inisial nama?"
          confirmLabel="Hapus Foto"
          cancelLabel="Batal"
          destructive
          busy={processing}
          onConfirm={() => void runRemove()}
          onCancel={() => setConfirmOpen(false)}
        />
      ) : null}
    </div>
  );
}
