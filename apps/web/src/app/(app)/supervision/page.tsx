'use client';
import Link from 'next/link';
import { Empty, ErrorBox, Loading, PageHead } from '@/components/ui';
import { useFetch } from '@/lib/api';
import { useMe } from '@/lib/me';
import { useI18n } from '@/i18n';

interface Dept {
  id: string;
  nameAr: string;
  nameEn: string;
  managerName: string | null;
  parentNameAr: string | null;
  parentNameEn: string | null;
  openConsults: number;
}
interface Member {
  id: string;
  name: string;
  username: string;
  direct: number;
  assistant: number;
}

/** Supervision: the departments the signed-in member of the advisory office oversees, directly or as an assistant. */
export default function SupervisionPage() {
  const { t, locale, fmtNumber } = useI18n();
  const { me } = useMe();
  const data = useFetch<{ direct: Dept[]; assistant: Dept[]; total: number; members: Member[] | null }>('/supervision');
  const ar = locale === 'ar';
  const name = (d: Dept) => (ar ? d.nameAr : d.nameEn);
  const parent = (d: Dept) => (ar ? d.parentNameAr : d.parentNameEn);

  const table = (rows: Dept[], emptyKey: string) =>
    rows.length === 0 ? (
      <Empty>{t(emptyKey)}</Empty>
    ) : (
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>{t('sup.col.dept')}</th>
              <th>{t('sup.col.parent')}</th>
              <th>{t('sup.col.manager')}</th>
              <th>{t('sup.col.consults')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((d) => (
              <tr key={d.id}>
                <td>
                  <Link href={`/departments/${d.id}`}>{name(d)}</Link>
                </td>
                <td>{parent(d) || '—'}</td>
                <td>{d.managerName || '—'}</td>
                <td>{d.openConsults ? <Link href="/requests">{fmtNumber(d.openConsults)}</Link> : fmtNumber(0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );

  return (
    <>
      <PageHead eyebrow={t('nav.sec.departments')} title={t('sup.title')} lede={t('sup.lede')} />
      {data.loading ? <Loading /> : data.error ? <ErrorBox error={data.error} /> : data.data ? (
        <>
          <p className="lede">{t('sup.total', { n: fmtNumber(data.data.total), direct: fmtNumber(data.data.direct.length), assistant: fmtNumber(data.data.assistant.length) })}</p>
          <section className="bunyan-surface" data-pad="true" aria-labelledby="sup-direct">
            <h2 id="sup-direct">
              {t('sup.direct')} ({fmtNumber(data.data.direct.length)})
            </h2>
            <p className="muted">{t('sup.direct.hint')}</p>
            {table(data.data.direct, 'sup.none')}
          </section>
          <section className="bunyan-surface" data-pad="true" aria-labelledby="sup-assistant">
            <h2 id="sup-assistant">
              {t('sup.assistant')} ({fmtNumber(data.data.assistant.length)})
            </h2>
            <p className="muted">{t('sup.assistant.hint')}</p>
            {table(data.data.assistant, 'sup.none')}
          </section>
          {data.data.members ? (
            <section className="bunyan-surface" data-pad="true" aria-labelledby="sup-members">
              <h2 id="sup-members">{t('sup.members')}</h2>
              <p className="muted">{t('sup.members.hint')}</p>
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>{t('sup.col.member')}</th>
                      <th>{t('sup.col.direct')}</th>
                      <th>{t('sup.col.assistant')}</th>
                      <th>{t('sup.col.sum')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.data.members.map((m) => (
                      <tr key={m.id} aria-current={me && me.id === m.id ? 'true' : undefined}>
                        <td>
                          {m.name} <span className="muted">@{m.username}</span>
                        </td>
                        <td>{fmtNumber(m.direct)}</td>
                        <td>{fmtNumber(m.assistant)}</td>
                        <td>
                          <strong>{fmtNumber(m.direct + m.assistant)}</strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}
        </>
      ) : null}
    </>
  );
}
