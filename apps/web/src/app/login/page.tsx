'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Logo } from '@/components/ui';
import { errorMessage, useI18n } from '@/i18n';

function LoginForm() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const rawNext = params.get('next') ?? '/';
  const next = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/';
  const [step, setStep] = useState<'password' | 'mfa'>('password');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(params.get('sso_error') ? errorMessage(t, params.get('sso_error') ?? undefined) : null);
  const [providers, setProviders] = useState<{ kind: 'oidc' | 'saml' }[]>([]);
  const other = locale === 'ar' ? 'en' : 'ar';

  useEffect(() => {
    document.title = `${t('login.title')} · ${t('app.name')}`;
  }, [t]);

  useEffect(() => {
    fetch('/sso/providers')
      .then((r) => r.json())
      .then((p) => Array.isArray(p) && setProviders(p))
      .catch(() => undefined);
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(step === 'password' ? '/api/auth/login' : '/api/auth/mfa', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(step === 'password' ? { username, password } : { code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(errorMessage(t, data.code, data.params));
        return;
      }
      if (step === 'password' && data.mfaRequired) {
        setStep('mfa');
        return;
      }
      router.replace(next);
      router.refresh();
    } catch {
      setError(t('err.network_error'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page" id="main">
      <aside className="auth-hero" aria-hidden="true">
        <Logo size={48} />
        <p className="auth-hero-name">{t('app.name')}</p>
        <p className="auth-hero-tag">{t('app.tagline')}</p>
        <ul>
          <li>{t('login.point1')}</li>
          <li>{t('login.point2')}</li>
          <li>{t('login.point3')}</li>
        </ul>
      </aside>
      <section className="auth-card" aria-labelledby="signin-title">
        <p className="auth-welcome">{t('login.welcome')}</p>
        <h1 id="signin-title">{step === 'password' ? t('login.title') : t('login.mfaTitle')}</h1>
        <form noValidate className="auth-form" onSubmit={submit}>
          {step === 'password' ? (
            <>
              <label htmlFor="username">{t('login.username')}</label>
              <input id="username" name="username" className="field" autoComplete="username" autoCapitalize="none" spellCheck={false} autoFocus value={username} onChange={(e) => setUsername(e.target.value)} />
              <label htmlFor="password">{t('login.password')}</label>
              <div className="row" style={{ flexWrap: 'nowrap' }}>
                <input id="password" name="password" className="field" type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
                <button type="button" className="atlas-btn" aria-pressed={show} onClick={() => setShow(!show)}>
                  {show ? t('login.hide') : t('login.show')}
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="small">{t('login.mfaHelp')}</p>
              <label htmlFor="code">{t('login.mfaCode')}</label>
              <input id="code" name="code" className="field" inputMode="numeric" autoComplete="one-time-code" autoFocus value={code} onChange={(e) => setCode(e.target.value)} />
            </>
          )}
          {error ? (
            <div className="auth-error" role="alert">
              {error}
            </div>
          ) : null}
          <button type="submit" className="atlas-btn" data-variant="primary" disabled={busy}>
            {step === 'password' ? t('login.submit') : t('login.verify')}
          </button>
        </form>
        {step === 'password' && providers.length ? (
          <div className="sso-buttons">
            <span className="small">{t('login.or')}</span>
            {providers.map((p) => (
              <a key={p.kind} className="atlas-btn" href={`/sso/start?kind=${p.kind}`}>
                {p.kind === 'oidc' ? t('login.ssoOidc') : t('login.ssoSaml')}
              </a>
            ))}
          </div>
        ) : null}
        <p className="small" style={{ marginTop: 'var(--space-4)' }}>
          <a href={`/api/locale?l=${other}&next=${encodeURIComponent('/login')}`} lang={other} hrefLang={other} aria-label={t('common.switchLanguageTo', { name: other === 'ar' ? 'العربية' : 'English' })}>
            {other === 'ar' ? 'العربية' : 'English'}
          </a>
        </p>
      </section>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
