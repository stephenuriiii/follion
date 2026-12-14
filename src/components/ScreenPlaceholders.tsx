import type { UserProfile, UserPurpose } from '../types';
import { navigate } from '../utils/router';

interface ScreenProps {
  profile: UserProfile;
}

const PURPOSE_GREETING: Record<UserPurpose, string> = {
  daily_log: 'Siap mencatat bacaan harianmu.',
  yearly_goal: 'Terus jaga ritme target tahunanmu.',
  study_research: 'Kelola bahan bacaan dan catatan risetmu.',
  collection: 'Susun koleksi buku pribadimu.',
};

export function BooksPlaceholder({ profile }: ScreenProps) {
  return (
    <section className="space-y-4">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)] m-0">
          Buku
        </h1>
        <p className="text-sm text-[var(--ink-secondary)] m-0">
          Halo, {profile.name}. {PURPOSE_GREETING[profile.purpose]}
        </p>
      </header>
      <div className="surface-card p-5">
        <p className="text-sm text-[var(--ink-secondary)] m-0">
          Layar daftar buku sedang disiapkan untuk tahap pengerjaan berikutnya.
        </p>
      </div>
    </section>
  );
}

export function BookDetailPlaceholder({ bookId }: { bookId: string }) {
  return (
    <section className="space-y-4">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)] m-0">
          Detail Buku
        </h1>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="btn-secondary"
        >
          Kembali
        </button>
      </header>
      <div className="surface-card p-5">
        <p className="text-sm text-[var(--ink-secondary)] m-0">
          Layar detail buku ({bookId}) sedang disiapkan untuk tahap pengerjaan berikutnya.
        </p>
      </div>
    </section>
  );
}

export function JournalPlaceholder({ profile }: ScreenProps) {
  return (
    <section className="space-y-4">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)] m-0">
          Jurnal
        </h1>
        <p className="text-sm text-[var(--ink-secondary)] m-0">
          Riwayat progres dan kutipan milik {profile.name}.
        </p>
      </header>
      <div className="surface-card p-5">
        <p className="text-sm text-[var(--ink-secondary)] m-0">
          Layar jurnal bacaan sedang disiapkan untuk tahap pengerjaan berikutnya.
        </p>
      </div>
    </section>
  );
}

export function StatsPlaceholder({ profile }: ScreenProps) {
  return (
    <section className="space-y-4">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)] m-0">
          Statistik
        </h1>
        <p className="text-sm text-[var(--ink-secondary)] m-0">
          Ringkasan kebiasaan membaca {profile.name}.
        </p>
      </header>
      <div className="surface-card p-5">
        <p className="text-sm text-[var(--ink-secondary)] m-0">
          Layar statistik dan streak sedang disiapkan untuk tahap pengerjaan berikutnya.
        </p>
      </div>
    </section>
  );
}

export function ProfilePlaceholder({ profile }: ScreenProps) {
  return (
    <section className="space-y-4">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)] m-0">
          Profil
        </h1>
        <p className="text-sm text-[var(--ink-secondary)] m-0">
          Pengaturan akun lokal untuk {profile.name}.
        </p>
      </header>
      <div className="surface-card p-5">
        <p className="text-sm text-[var(--ink-secondary)] m-0">
          Layar profil, ekspor data, dan instalasi aplikasi sedang disiapkan untuk tahap pengerjaan berikutnya.
        </p>
      </div>
    </section>
  );
}
