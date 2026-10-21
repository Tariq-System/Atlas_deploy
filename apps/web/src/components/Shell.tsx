'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { api, useFetch } from '@/lib/api';
import { CatalogProvider } from '@/lib/catalog';
import { Me, MeProvider } from '@/lib/me';
import { displayName, initials, parseName } from '@/lib/people';
import { useI18n } from '@/i18n';
import { Icon, Loading, Logo, ToastProvider } from './ui';
import { NotificationBell } from './NotificationBell';

interface NavItem {
  href: string;
  label: string;
  icon: string;
  permission?: string;
  badge?: 'approvals';
  exact?: boolean;
}
interface NavSection {
  label: string;
  items: NavItem[];
}

const NAV: NavSection[] = [
  {
    label: 'nav.sec.architecture',
    items: [
      { href: '/', label: 'nav.home', icon: 'home', exact: true },
      { href: '/repository', label: 'nav.repository', icon: 'layers' },
      { href: '/diagrams', label: 'nav.diagrams', icon: 'diagram' },
      { href: '/metamodel', label: 'nav.metamodel', icon: 'book' },
    ],
  },
  {
    label: 'nav.sec.governance',
    items: [
      { href: '/governance/change-sets', label: 'nav.changeSets', icon: 'flow' },
      { href: '/approvals', label: 'nav.approvals', icon: 'check', badge: 'approvals' },
      { href: '/tasks', label: 'nav.tasks', icon: 'task' },
      { href: '/questionnaires', label: 'nav.questionnaires', icon: 'clipboard' },
      { href: '/governance/workflows', label: 'nav.workflows', icon: 'list' },
      { href: '/governance/policy', label: 'nav.policy', icon: 'shield' },
    ],
  },
  {
    label: 'nav.sec.admin',
    items: [
      { href: '/admin/audit', label: 'nav.audit', icon: 'log', permission: 'audit.read' },
      { href: '/admin/users', label: 'nav.users', icon: 'users', permission: 'users.manage' },
      { href: '/admin/identity', label: 'nav.identity', icon: 'key', permission: 'sso.manage' },
      { href: '/admin/backups', label: 'nav.backups', icon: 'database', permission: 'backups.manage' },
      { href: '/admin/isolation', label: 'nav.isolation', icon: 'lock', permission: 'isolation.view' },
    ],
  },
];

const BLEED = /^\/diagrams\/[^/]+$/;

export function Shell({ children }: { children: React.ReactNode }) {
  const { t, locale } = useI18n();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const me = useFetch<Me>('/auth/me');
  const inbox = useFetch<{ awaitingMe: unknown[] }>('/governance/inbox');
  const main = useRef<HTMLElement>(null);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    // move focus to the page heading after navigation (keyboard and screen reader users)
    const h1 = document.getElementById('page-title');
    h1?.focus({ preventScroll: true });
  }, [pathname]);

  if (me.error) {
    if (typeof window !== 'undefined') window.location.href = `/login?next=${encodeURIComponent(pathname)}`;
    return <Loading />;
  }
  if (!me.data) return <Loading />;
  const user = me.data;
  const approvals = inbox.data?.awaitingMe.length ?? 0;
  const bleed = BLEED.test(pathname);

  const active = (item: NavItem) => (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + '/'));
  const current = NAV.flatMap((s) => s.items).find(active);
  const other = locale === 'ar' ? 'en' : 'ar';

  async function signOut() {
    await api('/auth/logout', { method: 'POST' }).catch(() => undefined);
    await fetch('/api/auth/logout', { method: 'POST' });
    router.replace('/login');
    router.refresh();
  }

  function toggleTheme() {
    const root = document.documentElement;
    const dark = root.getAttribute('data-mode') === 'dark' || (!root.getAttribute('data-mode') && window.matchMedia('(prefers-color-scheme: dark)').matches);
    const next = dark ? 'light' : 'dark';
    root.setAttribute('data-mode', next);
    document.cookie = `atlas_mode=${next}; path=/; max-age=31536000; samesite=lax`;
  }

  return (
    <MeProvider me={user}>
      <ToastProvider>
        <div className="shell" data-menu={open ? 'open' : 'closed'}>
          <nav className="shell-nav" aria-label={t('nav.main')}>
            <Link href="/" className="brand">
              <Logo size={36} />
              <span>
                <span className="brand-name">{t('app.name')}</span>
                <br />
                <span className="brand-sub">{t('app.subtitle')}</span>
              </span>
            </Link>
            {NAV.map((section) => {
              const items = section.items.filter((i) => !i.permission || user.permissions.includes(i.permission));
              if (!items.length) return null;
              return (
                <div key={section.label}>
                  <div className="nav-section">{t(section.label)}</div>
                  {items.map((item) => (
                    <Link key={item.href} href={item.href} className="atlas-nav" aria-current={active(item) ? 'page' : undefined}>
                      <span className="atlas-nav-label">
                        <Icon name={item.icon} />
                        <span>{t(item.label)}</span>
                      </span>
                      {item.badge === 'approvals' && approvals > 0 ? <span className="atlas-nav-count">{approvals}</span> : null}
                    </Link>
                  ))}
                </div>
              );
            })}
            <div className="nav-spacer" />
            <Link href="/security" className="atlas-nav" aria-current={pathname.startsWith('/security') ? 'page' : undefined}>
              <span className="atlas-nav-label">
                <Icon name="user" />
                <span>{t('nav.mySecurity')}</span>
              </span>
            </Link>
          </nav>
          <button type="button" className="shell-scrim" aria-label={t('common.close')} onClick={() => setOpen(false)} />
          <header className="shell-top">
            <button type="button" className="icon-btn menu-btn" aria-label={t('nav.menu')} aria-expanded={open} onClick={() => setOpen(!open)}>
              <Icon name="menu" />
            </button>
            <span className="top-title">{current ? t(current.label) : t('app.name')}</span>
            <span className="top-spacer" />
            <a className="atlas-btn" href={`/api/locale?l=${other}&next=${encodeURIComponent(pathname)}`} lang={other} hrefLang={other} aria-label={t('common.switchLanguageTo', { name: other === 'ar' ? 'العربية' : 'English' })}>
              {other === 'ar' ? 'العربية' : 'English'}
            </a>
            <button type="button" className="icon-btn" onClick={toggleTheme} aria-label={t('common.toggleTheme')}>
              <Icon name="sun" />
            </button>
            <NotificationBell />
            <div className="user-chip">
              <span className="hide-narrow">
                <strong>{displayName(user.name, locale)}</strong>
                <br />
                <span className="small">{parseName(user.name).title ?? ''}</span>
              </span>
              <span className="atlas-badge" data-tone="accent">
                {t(`role.${user.role}`)}
              </span>
              <span className="avatar" aria-hidden="true">
                {initials(user.name)}
              </span>
              <button type="button" className="icon-btn" onClick={signOut} aria-label={t('common.signOut')} title={t('common.signOut')}>
                <Icon name="logout" />
              </button>
            </div>
          </header>
          <main id="main" className="shell-main" data-bleed={bleed} ref={main} tabIndex={-1}>
            <div className="shell-content">
              <CatalogProvider>{children}</CatalogProvider>
            </div>
          </main>
        </div>
      </ToastProvider>
    </MeProvider>
  );
}
