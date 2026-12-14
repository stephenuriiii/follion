import type { ChangeEvent, ReactNode } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';

interface FieldProps {
  id?: string;
  label: string;
  required?: boolean;
  hint?: string;
  error?: string | null;
  className?: string;
  children: ReactNode;
}

export function Field({
  id,
  label,
  required = false,
  hint,
  error,
  className = '',
  children,
}: FieldProps) {
  return (
    <div className={className}>
      <label
        htmlFor={id}
        className="block text-xs font-semibold text-[var(--ink)] mb-1"
      >
        {label}
        {required ? ' *' : ''}
      </label>
      {children}
      {hint ? (
        <p className="text-xs text-[var(--ink-70)] mt-1 m-0 leading-relaxed">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p
          role="alert"
          className="text-xs font-semibold text-[var(--ink)] mt-1 m-0"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

interface SearchInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (nextValue: string) => void;
  onClear?: () => void;
  placeholder?: string;
  className?: string;
}

export function SearchInput({
  id,
  label,
  value,
  onChange,
  onClear,
  placeholder = 'Cari...',
  className = '',
}: SearchInputProps) {
  const hasValue = value.length > 0;
  return (
    <div className={`relative ${className}`}>
      <Search
        size={16}
        strokeWidth={2}
        aria-hidden="true"
        className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-70)] pointer-events-none"
      />
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <input
        id={id}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`field-search-input ${hasValue ? 'has-clear' : ''}`}
      />
      {hasValue ? (
        <button
          type="button"
          onClick={() => {
            onChange('');
            onClear?.();
          }}
          aria-label="Hapus pencarian"
          className="touch-expand absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8 inline-flex items-center justify-center rounded-[var(--radius-sm)] bg-transparent border-0 text-[var(--ink-70)] hover:text-[var(--ink)] cursor-pointer"
        >
          <X size={16} strokeWidth={2} aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

interface SelectFieldProps {
  id: string;
  value: string;
  onChange: (event: ChangeEvent<HTMLSelectElement>) => void;
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
  children: ReactNode;
}

export function SelectField({
  id,
  value,
  onChange,
  disabled = false,
  className = '',
  'aria-label': ariaLabel,
  children,
}: SelectFieldProps) {
  return (
    <div className={`field ${className}`}>
      <select
        id={id}
        value={value}
        onChange={onChange}
        disabled={disabled}
        aria-label={ariaLabel}
      >
        {children}
      </select>
      <ChevronDown
        size={16}
        strokeWidth={2}
        aria-hidden="true"
        className="field-chevron"
      />
    </div>
  );
}

interface DateFieldProps {
  id: string;
  value: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  disabled?: boolean;
  className?: string;
  min?: string;
  max?: string;
}

export function DateField({
  id,
  value,
  onChange,
  disabled = false,
  className = '',
  min,
  max,
}: DateFieldProps) {
  return (
    <div className={`field ${className}`}>
      <input
        id={id}
        type="date"
        value={value}
        onChange={onChange}
        disabled={disabled}
        min={min}
        max={max}
        onClick={(event) => {
          try {
            const input = event.currentTarget as HTMLInputElement & {
              showPicker?: () => void;
            };
            input.showPicker?.();
          } catch {
            // Abaikan jika peramban tidak mengizinkan showPicker secara programatik
          }
        }}
      />
      <ChevronDown
        size={16}
        strokeWidth={2}
        aria-hidden="true"
        className="field-chevron"
      />
    </div>
  );
}
