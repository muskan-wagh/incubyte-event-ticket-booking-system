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
      {error && <span className="mt-1 block text-xs font-medium text-rose-600" role="alert">{error}</span>}
      {!error && hint && <span className="mt-1 block text-xs text-slate-400">{hint}</span>}
    </label>
  );
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; hint?: string };
export function TextField({ label, error, hint, ...props }: InputProps) {
  return (
    <FormField label={label} error={error} hint={hint}>
      <input {...props} className={`input ${error ? 'border-rose-300 focus:ring-rose-100' : ''}`} />
    </FormField>
  );
}

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & { label: string; error?: string };
export function SelectField({ label, error, children, ...props }: SelectProps) {
  return (
    <FormField label={label} error={error}>
      <select {...props} className="input">{children}</select>
    </FormField>
  );
}
