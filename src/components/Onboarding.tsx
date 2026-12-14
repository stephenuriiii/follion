import { useEffect, useRef, useState, type FormEvent } from 'react';
import gsap from 'gsap';
import { Check } from 'lucide-react';
import type { UserAvatar, UserProfile, UserPurpose } from '../types';
import { saveAvatar, saveProfile, setSetting } from '../db/indexedDB';
import { today } from '../utils/dateHelpers';
import { hydrateProfileStore } from '../utils/profileStore';
import { requestPersistentStorage } from '../utils/pwa';
import { navigate } from '../utils/router';
import { AvatarPicker } from './AvatarPicker';
import { Field } from './FormFields';

interface OnboardingProps {
  onComplete: (profile: UserProfile) => void;
}

const PURPOSE_OPTIONS: ReadonlyArray<{ value: UserPurpose; label: string }> = [
  { value: 'daily_log', label: 'Mencatat bacaan harian' },
  { value: 'yearly_goal', label: 'Mengejar target tahunan' },
  { value: 'study_research', label: 'Bahan belajar atau riset' },
  { value: 'collection', label: 'Sekadar koleksi pribadi' },
];

export function Onboarding({ onComplete }: OnboardingProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [name, setName] = useState('');
  const [purpose, setPurpose] = useState<UserPurpose>('daily_log');
  const [avatarBlob, setAvatarBlob] = useState<Blob | null>(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (avatarPreviewUrl) {
        URL.revokeObjectURL(avatarPreviewUrl);
      }
    };
  }, [avatarPreviewUrl]);

  function replaceAvatarPreview(nextBlob: Blob | null) {
    setAvatarBlob(nextBlob);
    setAvatarPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return nextBlob ? URL.createObjectURL(nextBlob) : null;
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setErrorMsg('Nama panggilan wajib diisi sebelum masuk.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    const profile: UserProfile = {
      name: trimmed,
      purpose,
      createdAt: today(),
      onboarded: true,
    };

    try {
      await saveProfile(profile);
      let savedAvatar: UserAvatar | null = null;
      if (avatarBlob) {
        savedAvatar = {
          blob: avatarBlob,
          updatedAt: new Date().toISOString(),
        };
        await saveAvatar(savedAvatar);
      }
      const persisted = await requestPersistentStorage();
      await setSetting('storagePersisted', persisted);
      await import('./DashboardScreen');

      const finish = () => {
        hydrateProfileStore(profile, savedAvatar);
        navigate('/');
        onComplete(profile);
      };

      const el = containerRef.current;
      const reduceMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches;

      if (el && !reduceMotion) {
        gsap.to(el, {
          opacity: 0,
          duration: 0.2,
          ease: 'power2.out',
          onComplete: finish,
        });
      } else {
        finish();
      }
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Gagal menyimpan profil ke penyimpanan lokal.';
      setErrorMsg(message);
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-dvh bg-[var(--cream)] px-6 pt-[calc(32px+env(safe-area-inset-top,0px))] pb-[calc(32px+env(safe-area-inset-bottom,0px))] flex flex-col justify-center">
      <div ref={containerRef} className="w-full max-w-[440px] mx-auto">
        <header>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-[var(--ink)] m-0">
            Selamat datang di Follion
          </h1>
          <p className="text-sm text-[var(--ink-70)] m-0 mt-2 leading-relaxed">
            Catatan bacaan pribadi yang tersimpan langsung di perangkat ini.
          </p>
        </header>

        <form onSubmit={handleSubmit} noValidate className="mt-8">
          <div>
            <span className="block text-sm font-semibold text-[var(--ink)] mb-3">
              Foto profil (opsional)
            </span>
            <AvatarPicker
              name={name}
              avatarUrl={avatarPreviewUrl}
              size={64}
              busy={submitting}
              onSelectBlob={(blob) => replaceAvatarPreview(blob)}
              onRemove={() => replaceAvatarPreview(null)}
            />
          </div>

          <Field
            id="onboarding-name"
            label="Nama panggilan"
            className="mt-6"
          >
            <input
              id="onboarding-name"
              type="text"
              className="field-input"
              placeholder="Contoh: Diana"
              maxLength={40}
              required
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              disabled={submitting}
            />
          </Field>

          <div className="mt-8">
            <span
              id="onboarding-purpose-label"
              className="block text-sm font-semibold text-[var(--ink)]"
            >
              Tujuan utama memakai aplikasi
            </span>

            <div
              role="radiogroup"
              aria-labelledby="onboarding-purpose-label"
              className="mt-3 space-y-3"
            >
              {PURPOSE_OPTIONS.map((option) => {
                const selected = purpose === option.value;
                return (
                  <label
                    key={option.value}
                    className={`flex items-center justify-between gap-3 min-h-[56px] p-4 rounded-[var(--radius-md)] border-2 cursor-pointer transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--ink)] has-[:focus-visible]:outline-offset-2 ${
                      selected
                        ? 'border-[var(--terracotta)] bg-[var(--beige)] font-semibold'
                        : 'border-[var(--beige)] bg-[var(--cream)] hover:bg-[var(--beige)]/50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="purpose"
                      value={option.value}
                      checked={selected}
                      onChange={() => setPurpose(option.value)}
                      disabled={submitting}
                      className="sr-only"
                    />
                    <span className="text-sm text-[var(--ink)]">
                      {option.label}
                    </span>
                    {selected ? (
                      <Check
                        size={18}
                        strokeWidth={2.5}
                        className="text-[var(--ink)] shrink-0"
                        aria-hidden="true"
                      />
                    ) : null}
                  </label>
                );
              })}
            </div>
          </div>

          {errorMsg ? (
            <p
              role="alert"
              className="alert-banner-terracotta mt-6 m-0 font-semibold"
            >
              {errorMsg}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="btn-primary w-full min-h-[52px] mt-10"
          >
            {submitting ? 'Menyimpan...' : 'Masuk ke Follion'}
          </button>

          <p className="text-xs text-[var(--ink-70)] m-0 mt-4 text-center leading-relaxed">
            Seluruh data disimpan lokal di perangkat ini tanpa akun atau server.
          </p>
        </form>
      </div>
    </main>
  );
}
