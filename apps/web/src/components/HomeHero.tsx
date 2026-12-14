'use client';
import Link from 'next/link';
import { Icon } from './ui';
import { useI18n } from '@/i18n';

const QUICK = [
  { href: '/repository', icon: 'layers', key: 'nav.repository' },
  { href: '/diagrams', icon: 'diagram', key: 'nav.diagrams' },
  { href: '/governance/change-sets', icon: 'flow', key: 'nav.changeSets' },
  { href: '/departments', icon: 'users', key: 'nav.departments' },
  { href: '/requests', icon: 'clipboard', key: 'nav.requests' },
  { href: '/budget', icon: 'database', key: 'nav.budget' },
];

/** The opening banner of the home page and the shortcuts to the services people use most. */
export function HomeHero() {
  const { t } = useI18n();
  return (
    <>
      <section className="hero" aria-labelledby="hero-title">
        <p className="kicker">{t('dash.hero.kicker')}</p>
        <h2 id="hero-title">{t('dash.hero.title')}</h2>
        <p>{t('dash.hero.body')}</p>
        <div className="hero-actions">
          <Link className="bunyan-btn" href="/services">
            {t('dash.hero.services')}
          </Link>
          <Link className="bunyan-btn" data-variant="ghost" href="/guide">
            {t('dash.hero.guide')}
          </Link>
        </div>
      </section>
      <nav className="quick-grid" aria-label={t('dash.quick')}>
        {QUICK.map((q) => (
          <Link key={q.href} className="quick-tile" href={q.href}>
            <Icon name={q.icon} />
            <span>{t(q.key)}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}
