import { useState, type FormEvent } from 'react';
import { BellRing, Code2, Eye, EyeOff, Lock, Mail, Moon, Sun, User, X } from 'lucide-react';
import { t } from '../i18n';
import { api } from '../services/api';
import type { AuthUser, LanguageCode, ThemeMode } from '../types';

interface AuthScreenProps {
  lang: LanguageCode;
  theme: ThemeMode;
  notice?: string | null;
  onChangeLang: (lang: LanguageCode) => void;
  onToggleTheme: () => void;
  onAuthenticated: (payload: { user: AuthUser; token: string }) => void;
}

export function AuthScreen({
  lang,
  theme,
  notice,
  onChangeLang,
  onToggleTheme,
  onAuthenticated,
}: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showDeveloper, setShowDeveloper] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError(t(lang, 'authEmailRequired'));
      return;
    }

    if (mode === 'register') {
      if (!name.trim()) {
        setError(t(lang, 'authNameRequired'));
        return;
      }
      if (password.length < 8) {
        setError(t(lang, 'authPasswordShort'));
        return;
      }
      if (password !== confirmPassword) {
        setError(t(lang, 'authPasswordMismatch'));
        return;
      }
    } else if (!password) {
      setError(t(lang, 'authPasswordShort'));
      return;
    }

    setSubmitting(true);
    try {
      const result =
        mode === 'register'
          ? await api.register({
              name: name.trim(),
              email: trimmedEmail,
              password,
              language: lang,
            })
          : await api.login({
              email: trimmedEmail,
              password,
            });
      onAuthenticated({ user: result.user, token: result.token });
    } catch (err) {
      setError(err instanceof Error ? err.message : t(lang, 'toastSaveFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full flex-col overflow-x-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Top Bar */}
      <header className="flex min-h-16 w-full items-center justify-between gap-2 border-b border-slate-200 bg-white/90 px-3 py-2 backdrop-blur sm:gap-4 sm:px-8 dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white sm:h-9 sm:w-9 dark:bg-teal-600">
            <BellRing className="h-4 w-4" />
          </div>
          <span className="truncate text-xs font-bold leading-snug tracking-tight sm:text-base">
            {t(lang, 'brand')}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div
            role="group"
            aria-label={lang === 'am' ? 'ቋንቋ' : 'Language'}
            className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800"
          >
            <button
              type="button"
              onClick={() => onChangeLang('en')}
              aria-pressed={lang === 'en'}
              className={`whitespace-nowrap rounded-md px-2 py-1 text-xs font-semibold transition-colors sm:px-2.5 ${
                lang === 'en'
                  ? 'bg-white text-teal-800 shadow-sm dark:bg-slate-900 dark:text-teal-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <span className="sm:hidden">EN</span>
              <span className="hidden sm:inline">English</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeLang('am')}
              aria-pressed={lang === 'am'}
              className={`whitespace-nowrap rounded-md px-2 py-1 text-xs font-semibold transition-colors sm:px-2.5 ${
                lang === 'am'
                  ? 'bg-white text-teal-800 shadow-sm dark:bg-slate-900 dark:text-teal-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <span className="sm:hidden">አማ</span>
              <span className="hidden sm:inline">አማርኛ</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            className="shrink-0 rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            aria-label={t(lang, 'themeToggleLabel')}
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Main Centered Auth Card */}
      <main className="flex w-full flex-1 items-center justify-center px-4 py-6 sm:px-6 sm:py-10">
        <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-center">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              {mode === 'login' ? t(lang, 'authSignInTitle') : t(lang, 'authSignUpTitle')}
            </h1>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
              {mode === 'login' ? t(lang, 'authSignInSubtitle') : t(lang, 'authSignUpSubtitle')}
            </p>
          </div>

          {/* Mode Tabs */}
          <div className="mt-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`rounded-lg py-2 text-sm font-medium transition-colors ${
                mode === 'login'
                  ? 'bg-white text-teal-800 shadow-sm dark:bg-slate-900 dark:text-teal-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {t(lang, 'authTabSignIn')}
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`rounded-lg py-2 text-sm font-medium transition-colors ${
                mode === 'register'
                  ? 'bg-white text-teal-800 shadow-sm dark:bg-slate-900 dark:text-teal-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {t(lang, 'authTabSignUp')}
            </button>
          </div>

          {notice && !error && (
            <div
              role="status"
              className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
            >
              {notice}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
            >
              {error}
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
            {mode === 'register' && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  {t(lang, 'authFullName')}
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    required
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t(lang, 'authFullNamePlaceholder')}
                    className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                {t(lang, 'authEmail')}
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t(lang, 'authEmailPlaceholder')}
                  className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                {t(lang, 'authPassword')}
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={mode === 'register' ? 8 : 1}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t(lang, 'authPasswordPlaceholder')}
                  className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-10 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  {t(lang, 'authConfirmPassword')}
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={t(lang, 'authConfirmPasswordPlaceholder')}
                    className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-teal-700 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-60 dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              {submitting
                ? t(lang, 'authWorking')
                : mode === 'login'
                  ? t(lang, 'authSignInBtn')
                  : t(lang, 'authSignUpBtn')}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-slate-500 dark:text-slate-400">
            {mode === 'login' ? t(lang, 'authNoAccountPrompt') : t(lang, 'authHaveAccountPrompt')}{' '}
            <button
              type="button"
              onClick={() => switchMode(mode === 'login' ? 'register' : 'login')}
              className="font-semibold text-teal-700 hover:underline dark:text-teal-400"
            >
              {mode === 'login' ? t(lang, 'authTabSignUp') : t(lang, 'authTabSignIn')}
            </button>
          </p>

          <div className="mt-4 border-t border-slate-100 pt-3.5 text-center dark:border-slate-800">
            <button
              type="button"
              onClick={() => setShowDeveloper(true)}
              className="text-xs font-semibold text-slate-600 transition-colors hover:text-teal-700 hover:underline dark:text-slate-300 dark:hover:text-teal-300"
            >
              {t(lang, 'navDevelopedBy')}
            </button>
          </div>
        </div>
      </main>

      {showDeveloper && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={t(lang, 'navDevelopedBy')}
          onClick={() => setShowDeveloper(false)}
        >
          <div
            className="relative w-full max-w-md rounded-2xl border border-slate-200 bg-white px-6 py-10 text-center shadow-xl sm:px-8 sm:py-12 dark:border-slate-800 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowDeveloper(false)}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              aria-label={t(lang, 'close')}
            >
              <X className="h-4 w-4" />
            </button>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
              <Code2 className="h-6 w-6" />
            </div>
            <p className="mt-4 text-xs font-medium text-slate-500 dark:text-slate-400">
              {t(lang, 'brand')}
            </p>
            <div className="mx-auto my-6 h-px w-40 bg-slate-200 dark:bg-slate-800" />
            <p className="text-sm font-semibold tracking-wide text-slate-700 dark:text-slate-300">
              {t(lang, 'developedByRole')}
            </p>
            <h2 className="mt-4 text-3xl font-bold tracking-tight text-teal-700 dark:text-teal-300">
              {t(lang, 'developedByName')}
            </h2>
          </div>
        </div>
      )}
    </div>
  );
}
