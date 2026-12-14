import { useState, type FormEvent } from 'react';
import type { UserProfile, UserPurpose } from '../types';
import { saveProfile, setSetting } from '../db/indexedDB';
import { today } from '../utils/dateHelpers';
import { requestPersistentStorage } from '../utils/pwa';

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
  const [name, setName] = useState('');
  const [purpose, setPurpose] = useState<UserPurpose>('daily_log');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setErrorMsg('Nama wajib diisi sebelum masuk.');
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
      const persisted = await requestPersistentStorage();
      await setSetting('storagePersisted', persisted);
      onComplete(profile);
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
    <main className="min-h-dvh flex items-center justify-center p-4 bg-[var(--surface-app)]">
      <section
        aria-labelledby="onboarding-heading"
        className="surface-card w-full max-w-md p-6 sm:p-8"
      >
        <div className="flex items-center gap-3 mb-5">
          <img
            src="/icons/icon-192.png"
            alt="Logo bookqu"
            width={44}
            height={44}
            className="rounded-lg shrink-0"
          />
          <div>
            <h1
              id="onboarding-heading"
              className="text-xl font-bold tracking-tight text-[var(--ink-primary)] m-0"
            >
              Selamat datang di bookqu
            </h1>
            <p className="text-sm text-[var(--ink-secondary)] m-0">
              Catatan buku pribadi yang tersimpan langsung di perangkat ini.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <div>
            <label
              htmlFor="onboarding-name"
              className="block text-sm font-semibold text-[var(--ink-primary)] mb-1.5"
            >
              Nama panggilan
            </label>
            <input
              id="onboarding-name"
              type="text"
              className="field-input"
              placeholder="Contoh: Raka"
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
          </div>

          <fieldset className="border-0 p-0 m-0">
            <legend className="text-sm font-semibold text-[var(--ink-primary)] mb-2">
              Tujuan utama memakai aplikasi
            </legend>
            <div className="space-y-2">
              {PURPOSE_OPTIONS.map((option) => {
                const selected = purpose === option.value;
                return (
                  <label
                    key={option.value}
                    className={`flex items-center gap-3 px-3.5 py-2.5 min-h-[44px] rounded-[var(--radius-md)] border cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[var(--status-reading)] border-[var(--ink-primary)] font-semibold'
                        : 'bg-[var(--surface-card)] border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="purpose"
                      value={option.value}
                      checked={selected}
                      onChange={() => setPurpose(option.value)}
                      disabled={submitting}
                      className="w-4 h-4 accent-[var(--ink-primary)] shrink-0"
                    />
                    <span className="text-sm text-[var(--ink-primary)]">
                      {option.label}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {errorMsg ? (
            <p
              role="alert"
              className="text-sm px-3 py-2 rounded-[var(--radius-sm)] bg-[var(--danger-bg)] text-[var(--danger-ink)] border border-[var(--danger-border)] m-0"
            >
              {errorMsg}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="btn-primary w-full"
          >
            {submitting ? 'Menyimpan...' : 'Masuk ke bookqu'}
          </button>
        </form>
      </section>
    </main>
  );
}
