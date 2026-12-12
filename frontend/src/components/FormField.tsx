import type { InputHTMLAttributes, SelectHTMLAttributes, ReactNode } from 'react';

export function FormField({
  label, error, hint, children,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {error && <span className="mt-1 block text-[12px] font-medium text-red-600" role="alert">{error}</span>}
      {!error && hint && <span className="mt-1 block text-[12px] text-ink-ghost">{hint}</span>}
    </label>
  );
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; hint?: string };
export function TextField({ label, error, hint, ...props }: InputProps) {
  return (
    <FormField label={label} error={error} hint={hint}>
      <input {...props} aria-invalid={error ? true : undefined}
        className={`input ${error ? 'border-red-300 focus:border-red-400 focus:ring-red-100' : ''}`} />
    </FormField>
  );
}

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & { label: string; error?: string };
export function SelectField({ label, error, children, ...props }: SelectProps) {
  return (
    <FormField label={label} error={error}>
      <select {...props} aria-invalid={error ? true : undefined} className="input">{children}</select>
    </FormField>
  );
}
