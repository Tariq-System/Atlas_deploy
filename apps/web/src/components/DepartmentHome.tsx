'use client';
import Link from 'next/link';
import { Empty, ErrorBox, Icon, Loading, PageHead } from '@/components/ui';
import { useFetch } from '@/lib/api';
import { useMe } from '@/lib/me';
import { useI18n } from '@/i18n';

const TILES = [
  { href: '/departments', icon: 'building', key: 'nav.departments' },
  { href: '/requests', icon: 'clipboard', key: 'nav.requests' },
  { href: '/budget', icon: 'wallet', key: 'nav.budget' },
  { href: '/licenses', icon: 'key', key: 'nav.licenses' },
];

/** The home page of a department manager: only the department he or she manages and what belongs to it. */
export function DepartmentHome() {
  const { t, locale } = useI18n();
  const { me } = useMe();
  const list = useFetch<{ rows: { id: string; nameAr: string; nameEn: string; managerId: string | null }[] }>('/departments');
  const mine = (list.data?.rows ?? []).filter((d) => d.managerId === me.id);
  const shown = mine.length ? mine : list.data?.rows ?? [];
  return (
    <>
      <PageHead title={t('dh.title')} lede={t('dh.lede')} />
      {list.loading ? (
        <Loading />
      ) : list.error ? (
        <ErrorBox error={list.error} />
      ) : (
        <>
          {shown.length === 0 ? (
            <Empty>{t('dh.none')}</Empty>
          ) : (
            <section className="bunyan-surface" data-pad="true" aria-labelledby="dh-mine">
              <h2 id="dh-mine">{t('dh.mine')}</h2>
              <ul className="svc-steps">
                {shown.map((d) => (
                  <li key={d.id}>
                    <Link href={`/departments/${d.id}`}>{locale === 'ar' ? d.nameAr : d.nameEn}</Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <nav className="quick-grid" aria-label={t('dash.quick')}>
            {TILES.map((q) => (
              <Link key={q.href} className="quick-tile" href={q.href}>
                <Icon name={q.icon} />
                <span>{t(q.key)}</span>
              </Link>
            ))}
          </nav>
        </>
      )}
    </>
  );
}
