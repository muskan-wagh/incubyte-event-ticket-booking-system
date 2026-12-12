import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { AuthShell } from './AuthShell';
import { TextField } from '../components/FormField';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { describeError } from '../api/client';

export function Register() {
  const { register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ full_name: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));

  function validate() {
    const next: Record<string, string> = {};
    if (!form.full_name.trim()) next.full_name = 'Please enter your name';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) next.email = 'Enter a valid email address';
    if (form.password.length < 8) next.password = 'Password must be at least 8 characters';
    if (form.confirm !== form.password) next.confirm = 'Passwords do not match';
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setServerError('');
    if (!validate()) return;
    setBusy(true);
    try {
      await register(form.email, form.password, form.full_name);
      showToast('Account created. Welcome aboard!');
      navigate('/events', { replace: true });
    } catch (error) {
      setServerError(describeError(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Create your account" subtitle="Book seats in seconds. No queues, no hassle."
      footer={<>Already have an account? <Link className="font-medium text-ink underline underline-offset-4" to="/login">Log in</Link></>}>
      <form onSubmit={submit} noValidate className="space-y-4">
        {serverError && (
          <div role="alert" className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-[13px] text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{serverError}
          </div>
        )}
        <TextField label="Full name" autoComplete="name" placeholder="Asha Sharma" value={form.full_name}
          error={errors.full_name} onChange={(event) => set('full_name', event.target.value)} />
        <TextField label="Email" type="email" autoComplete="email" placeholder="you@example.com" value={form.email}
          error={errors.email} onChange={(event) => set('email', event.target.value)} />
        <TextField label="Password" type="password" autoComplete="new-password" placeholder="At least 8 characters"
          value={form.password} error={errors.password} onChange={(event) => set('password', event.target.value)} />
        <TextField label="Confirm password" type="password" autoComplete="new-password" placeholder="Repeat your password"
          value={form.confirm} error={errors.confirm} onChange={(event) => set('confirm', event.target.value)} />
        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy ? 'Creating account…' : 'Create account'}
        </button>
      </form>
    </AuthShell>
  );
}
