// @ts-nocheck
'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Badge, Button, Dialog, Empty, ErrorBox, Field, Icon, Loading, Metric, PageHead, Tabs, useErrorToast } from '@/components/ui';
import { api, useFetch } from '@/lib/api';
import { STATUS_TONE } from '@/lib/decisions';
import { useMe } from '@/lib/me';
import { displayName } from '@/lib/people';
import { useI18n } from '@/i18n';

const TABS = ['all', 'review', 'due', 'mine', 'structural'];

export default function DecisionsPage() {
  const { t, locale, fmtNumber, fmtDate } = useI18n();
  const { can } = useMe();
  const router = useRouter();
  const onError = useErrorToast();
  const [tab, setTab] = useState('all');
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ title: '', structural: false });
  const [busy, setBusy] = useState(false);
  const list = useFetch(`/decisions?filter=${tab}&q=${encodeURIComponent(q)}`);
  const stats = useFetch('/decisions/stats');

  const create = async () => {
    setBusy(true);
    try {
      const d = await api('/decisions', { method: 'POST', body: form });
      router.push(`/decisions/${d.id}`);
    } catch (e) {
      onError(e);
      setBusy(false);
    }
  };

  const s = stats.data;
  return (
    <>
      <PageHead
        help="g11"
        eyebrow={t('nav.sec.governance')}
        title={t('dec.title')}
        lede={t('dec.lede')}
        actions={
          can('decision.write') ? (
            <Button variant="primary" onClick={() => setCreating(true)}>
              <Icon name="plus" /> {t('dec.new')}
            </Button>
          ) : null
        }
      />
      {s ? (
        <div className="metrics" role="group" aria-label={t('dec.title')}>
          <Metric label={t('dec.metric.total')} value={fmtNumber(s.total)} />
          <Metric label={t('dec.metric.review')} value={fmtNumber(s.byStatus.in_review ?? 0)} />
          <Metric label={t('dec.metric.due')} value={fmtNumber(s.due)} tone={s.due ? 'warning' : undefined} />
          <Metric label={t('dec.metric.structural')} value={fmtNumber(s.structural)} />
        </div>
      ) : null}

      <section className="section" aria-label={t('dec.title')}>
        <div className="toolbar">
          <Tabs label={t('dec.title')} value={tab} onChange={setTab} tabs={TABS.map((k) => ({ key: k, label: t(`dec.tab.${k}`) }))} />
          <input type="search" className="field" aria-label={t('dec.search')} placeholder={t('dec.search')} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {list.loading && !list.data ? <Loading /> : list.error ? <ErrorBox error={list.error} /> : !list.data.rows.length ? (
          <Empty>{t('dec.empty')}</Empty>
        ) : (
          <div className="bunyan-surface table-scroll">
            <table className="data-table">
              <caption className="impact-cap">{t('dec.count', { n: fmtNumber(list.data.total) })}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('dec.col.code')}</th>
                  <th scope="col">{t('dec.col.title')}</th>
                  <th scope="col">{t('dec.col.status')}</th>
                  <th scope="col">{t('dec.col.elements')}</th>
                  <th scope="col">{t('dec.col.revisit')}</th>
                  <th scope="col">{t('dec.col.author')}</th>
                </tr>
              </thead>
              <tbody>
                {list.data.rows.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <Link href={`/decisions/${d.id}`}>{d.code}</Link>
                    </td>
                    <td>
                      <Link href={`/decisions/${d.id}`}>{d.title}</Link> {d.structural ? <Badge>{t('dec.structural')}</Badge> : null}
                    </td>
                    <td>
                      <Badge tone={STATUS_TONE[d.status]}>{t(`dec.status.${d.status}`)}</Badge>
                    </td>
                    <td>{fmtNumber(d.elementCount)}</td>
                    <td>
                      {d.revisitDate ? fmtDate(d.revisitDate) : '-'} {d.revisitDue ? <Badge tone="warning">{t('dec.due')}</Badge> : null}
                    </td>
                    <td>{displayName(d.createdByName, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {creating ? (
        <Dialog
          title={t('dec.new')}
          onClose={() => setCreating(false)}
          actions={
            <>
              <Button onClick={() => setCreating(false)}>{t('common.cancel')}</Button>
              <Button variant="primary" disabled={busy || form.title.trim().length < 3} onClick={create}>
                {t('dec.new.create')}
              </Button>
            </>
          }
        >
          <p className="lede">{t('dec.new.hint')}</p>
          <Field label={t('dec.f.title')}>{(id) => <input id={id} className="field" value={form.title} maxLength={200} onChange={(e) => setForm({ ...form, title: e.target.value })} />}</Field>
          <label className="check-row">
            <input type="checkbox" checked={form.structural} onChange={(e) => setForm({ ...form, structural: e.target.checked })} /> {t('dec.f.structural')}
          </label>
          <p className="small">{t('dec.f.structural.hint')}</p>
        </Dialog>
      ) : null}
    </>
  );
}
