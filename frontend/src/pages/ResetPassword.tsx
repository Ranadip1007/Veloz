import { KeyRound } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Empty, PasswordInput } from '../components/ui';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import type { User } from '../lib/types';

/** Opened from the emailed link: /reset-password?token=… */
export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const { signIn, toast, setAuthOpen } = useApp();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = String(form.get('password'));
    if (password !== String(form.get('confirm'))) return setError('The two passwords do not match');
    setBusy(true);
    setError('');
    try {
      const res = await api<{ token: string; user: User }>('/auth/reset-password', 'POST', { token, password });
      signIn(res.token, res.user);
      toast('Password changed. You are signed in.');
      navigate(res.user.role === 'admin' ? '/admin' : '/', { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (!/^[a-f0-9]{64}$/.test(token)) {
    return (
      <div className="wrap max-w-lg pt-10">
        <Empty icon={KeyRound} title="This reset link is incomplete">
          <p>Open the link from your email again, or request a new one.</p>
          <button onClick={() => setAuthOpen(true)} className="btn-primary mt-4">Sign in or reset</button>
        </Empty>
      </div>
    );
  }

  return (
    <div className="wrap max-w-md pt-10">
      <div className="card p-6">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-sun text-forest"><KeyRound size={26} /></span>
        <h1 className="mt-4 text-4xl">Choose a new password</h1>
        <p className="mt-1 text-sm text-muted">Use 8 or more characters. This link works once and expires 30 minutes after it was sent.</p>
        <form onSubmit={submit} className="mt-5 space-y-3">
          <PasswordInput name="password" placeholder="New password" aria-label="New password" minLength={8} maxLength={72} autoComplete="new-password" required autoFocus />
          <PasswordInput name="confirm" placeholder="Repeat new password" aria-label="Repeat new password" minLength={8} maxLength={72} autoComplete="new-password" required />
          {error && <p role="alert" className="text-sm font-semibold text-tomato dark:text-carrot">{error}</p>}
          <button className="btn-primary w-full" disabled={busy}>{busy ? 'Saving…' : 'Save and sign in'}</button>
        </form>
      </div>
    </div>
  );
}
