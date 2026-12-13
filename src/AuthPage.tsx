import { useState } from 'react';
import { GraduationCap, Eye, EyeOff, Loader2 } from 'lucide-react';
import { loginUser, registerUser } from '@/db';
import { validateLogin, validateRegister, type FormErrors } from '@/validation';
import type { Role, User } from '@/types';

interface Props {
  onAuth: (user: User) => void;
}

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20';

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1.5 text-xs font-medium text-red-600">{message}</p>;
}

export default function AuthPage({ onAuth }: Props) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [form, setForm] = useState({
    name: '',
    usn: '',
    email: '',
    password: '',
    role: 'student' as Role,
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const set = (key: keyof typeof form) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
    setServerError('');
  };

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setErrors({});
    setServerError('');
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const nextErrors =
      mode === 'login'
        ? validateLogin({ email: form.email, password: form.password })
        : validateRegister(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setBusy(true);
    setServerError('');
    try {
      const user =
        mode === 'login'
          ? await loginUser(form.email, form.password)
          : await registerUser({
              name: form.name.trim(),
              usn: form.usn.trim(),
              email: form.email.trim(),
              password: form.password,
              role: form.role,
            });
      onAuth(user);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600 shadow-lg shadow-indigo-600/30">
            <GraduationCap className="h-8 w-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">UniShares</h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Campus academic resource &amp; book exchange
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-900/5 sm:p-8">
          <div className="mb-6 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
            {(['login', 'register'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => switchMode(m)}
                className={`rounded-md py-2 text-sm font-semibold capitalize transition ${
                  mode === m
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {m === 'login' ? 'Sign in' : 'Register'}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {mode === 'register' && (
              <>
                <div>
                  <label htmlFor="name" className="mb-1.5 block text-sm font-medium text-slate-700">
                    Full name
                  </label>
                  <input
                    id="name"
                    type="text"
                    value={form.name}
                    onChange={(e) => set('name')(e.target.value)}
                    placeholder="Priya Sharma"
                    className={inputClass}
                  />
                  <FieldError message={errors.name} />
                </div>
                <div>
                  <label htmlFor="usn" className="mb-1.5 block text-sm font-medium text-slate-700">
                    USN
                  </label>
                  <input
                    id="usn"
                    type="text"
                    value={form.usn}
                    onChange={(e) => set('usn')(e.target.value)}
                    placeholder="e.g. 1RV22CS001"
                    className={inputClass}
                  />
                  <FieldError message={errors.usn} />
                </div>
                <div>
                  <span className="mb-1.5 block text-sm font-medium text-slate-700">Role</span>
                  <div className="grid grid-cols-2 gap-3">
                    {(['student', 'admin'] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => set('role')(r)}
                        className={`rounded-lg border px-3 py-2 text-sm font-semibold capitalize transition ${
                          form.role === r
                            ? 'border-indigo-600 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-600/20'
                            : 'border-slate-300 text-slate-600 hover:border-slate-400'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-slate-700">
                Email
              </label>
              <input
                id="email"
                type="email"
                value={form.email}
                onChange={(e) => set('email')(e.target.value)}
                placeholder={mode === 'login' ? 'student@unishares.edu' : 'you@college.edu'}
                className={inputClass}
              />
              <FieldError message={errors.email} />
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-slate-700">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={form.password}
                  onChange={(e) => set('password')(e.target.value)}
                  placeholder={mode === 'login' ? 'Enter your password' : 'Minimum 6 characters'}
                  className={`${inputClass} pr-11`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-slate-600"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <FieldError message={errors.password} />
            </div>

            {serverError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700">
                {serverError}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === 'login' ? 'Sign in' : 'Create account'}
            </button>
          </form>

          {mode === 'login' && (
            <div className="mt-6 rounded-lg border border-indigo-100 bg-indigo-50/60 px-4 py-3 text-xs leading-relaxed text-indigo-900">
              <p className="font-semibold">Demo accounts</p>
              <p className="mt-1">
                Student — student@unishares.edu / student123
                <br />
                Admin — admin@unishares.edu / admin123
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
