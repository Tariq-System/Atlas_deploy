// @ts-nocheck
'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Collapsible } from '@/components/Collapsible';
import { Badge, Button, Dialog, Empty, ErrorBox, Field, Icon, Loading, Metric, PageHead, Tabs, useErrorToast } from '@/components/ui';
import { api, useFetch } from '@/lib/api';
import { STATUS_TONE } from '@/lib/decisions';
import { useMe } from '@/lib/me';
import { displayName } from '@/lib/people';
import { useI18n } from '@/i18n';

const TABS = ['all', 'review', 'due', 'mine', 'structural'];
/** The road of a decision, left to right (right to left in Arabic), and the two ends it can take instead. */
const ROAD = ['draft', 'in_review', 'approved', 'implemented', 'verified'];
const OFF_ROAD = ['rejected', 'superseded'];

export default function DecisionsPage() {
  const { t, locale, fmtNumber, fmtDate } = useI18n();
  const { can } = useMe();
  const router = useRouter();
  const onError = useErrorToast();
  const [tab, setTab] = useState('all');
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ title: '', structural: false });
  const [busy, setBusy] = useState(false);
  const list = useFetch(`/decisions?filter=${tab}&status=${status}&q=${encodeURIComponent(q)}`);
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
  const coverage = s && s.elements ? Math.round((100 * s.covered) / s.elements) : 0;
  const pickStatus = (k) => setStatus(status === k ? '' : k);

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

      <Collapsible id="dec-guide" title={t('dec.guide.title')} boxed>
        <div className="dec-guide">
          <div className="dec-guide-card" data-k="why">
            <h3>{t('dec.guide.why')}</h3>
            <ul>
              {['why1', 'why2', 'why3', 'why4'].map((k) => (
                <li key={k}>{t(`dec.guide.${k}`)}</li>
              ))}
            </ul>
          </div>
          <div className="dec-guide-card" data-k="how">
            <h3>{t('dec.guide.how')}</h3>
            <ol>
              {['how1', 'how2', 'how3', 'how4', 'how5'].map((k) => (
                <li key={k}>{t(`dec.guide.${k}`)}</li>
              ))}
            </ol>
          </div>
          <div className="dec-guide-card" data-k="effect">
            <h3>{t('dec.guide.effect')}</h3>
            <dl>
              {['add', 'edit', 'discard', 'approve', 'supersede', 'delete'].map((k) => (
                <div key={k}>
                  <dt>{t(`dec.guide.e.${k}`)}</dt>
                  <dd>{t(`dec.guide.e.${k}.text`)}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </Collapsible>

      {s ? (
        <div className="metrics rm-metrics" role="group" aria-label={t('dec.title')}>
          <Metric label={t('dec.metric.total')} value={fmtNumber(s.total)} />
          <Metric label={t('dec.metric.review')} value={fmtNumber(s.byStatus.in_review ?? 0)} tone={s.byStatus.in_review ? 'warning' : undefined} />
          <Metric label={t('dec.metric.due')} value={fmtNumber(s.due)} tone={s.due ? 'warning' : undefined} />
          <Metric label={t('dec.metric.coverage')} value={`${fmtNumber(coverage)}%`} hint={t('dec.metric.coverage.hint', { n: fmtNumber(s.covered), m: fmtNumber(s.elements) })} />
        </div>
      ) : null}

      {s ? (
        <nav className="dec-road" aria-label={t('dec.road')}>
          <ol>
            {ROAD.map((k, i) => (
              <li key={k}>
                <button type="button" className="dec-step" data-tone={STATUS_TONE[k] ?? 'neutral'} data-active={status === k ? 'true' : undefined} aria-pressed={status === k} onClick={() => pickStatus(k)}>
                  <span className="dec-step-n">{fmtNumber(s.byStatus[k] ?? 0)}</span>
                  <span className="dec-step-l">{t(`dec.status.${k}`)}</span>
                </button>
                {i < ROAD.length - 1 ? <span className="dec-arrow" aria-hidden="true" /> : null}
              </li>
            ))}
          </ol>
          <ul className="dec-off">
            {OFF_ROAD.map((k) => (
              <li key={k}>
                <button type="button" className="dec-step small" data-tone={STATUS_TONE[k] ?? 'neutral'} data-active={status === k ? 'true' : undefined} aria-pressed={status === k} onClick={() => pickStatus(k)}>
                  <span className="dec-step-n">{fmtNumber(s.byStatus[k] ?? 0)}</span>
                  <span className="dec-step-l">{t(`dec.status.${k}`)}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}

      <section className="section" aria-label={t('dec.title')}>
        <div className="toolbar">
          <Tabs label={t('dec.title')} value={tab} onChange={setTab} tabs={TABS.map((k) => ({ key: k, label: t(`dec.tab.${k}`) }))} />
          <input type="search" className="field" aria-label={t('dec.search')} placeholder={t('dec.search')} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {status ? (
          <p className="small">
            <Badge tone={STATUS_TONE[status]}>{t(`dec.status.${status}`)}</Badge>{' '}
            <Button size="sm" onClick={() => setStatus('')}>
              {t('dec.clearStatus')}
            </Button>
          </p>
        ) : null}
        {list.loading && !list.data ? (
          <Loading />
        ) : list.error ? (
          <ErrorBox error={list.error} />
        ) : !list.data.rows.length ? (
          <Empty>{t('dec.empty')}</Empty>
        ) : (
          <>
            <p className="small">{t('dec.count', { n: fmtNumber(list.data.total) })}</p>
            <ul className="dec-cards">
              {list.data.rows.map((d) => (
                <li key={d.id} className="dec-card" data-tone={STATUS_TONE[d.status] ?? 'neutral'}>
                  <div className="dec-card-top">
                    <Link href={`/decisions/${d.id}`} className="dec-code">
                      {d.code}
                    </Link>
                    <Badge tone={STATUS_TONE[d.status]}>{t(`dec.status.${d.status}`)}</Badge>
                    {d.structural ? <Badge tone="accent">{t('dec.structural')}</Badge> : null}
                    {d.revisitDue ? <Badge tone="warning">{t('dec.due')}</Badge> : null}
                  </div>
                  <h3>
                    <Link href={`/decisions/${d.id}`}>{d.title}</Link>
                  </h3>
                  {d.status === 'in_review' ? (
                    <div className="dec-progress" role="img" aria-label={t('dec.approvalsOf', { n: fmtNumber(d.approvals), m: fmtNumber(d.required) })}>
                      <span style={{ width: `${Math.min(100, Math.round((100 * d.approvals) / d.required))}%` }} />
                      <small>{t('dec.approvalsOf', { n: fmtNumber(d.approvals), m: fmtNumber(d.required) })}</small>
                    </div>
                  ) : null}
                  <dl className="dec-meta">
                    <div>
                      <dt>{t('dec.col.elements')}</dt>
                      <dd>{fmtNumber(d.elementCount)}</dd>
                    </div>
                    <div>
                      <dt>{t('dec.col.revisit')}</dt>
                      <dd>{d.revisitDate ? fmtDate(d.revisitDate) : '-'}</dd>
                    </div>
                    <div>
                      <dt>{t('dec.col.author')}</dt>
                      <dd>{displayName(d.createdByName, locale)}</dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>
          </>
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
