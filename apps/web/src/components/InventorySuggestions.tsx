// @ts-nocheck
'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Badge, Button, Empty, Icon, useErrorToast, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { useI18n } from '@/i18n';

/**
 * "Opportunities to build relationships with the service": once a request is applied, the model reads what it wrote and the
 * repository, and proposes what the new elements could be linked to, with the relation and the viewpoints they belong to.
 * Each link is created through the repository, so the review policy still applies.
 */
export function InventorySuggestions({ requestId }) {
  const { t, loc } = useI18n();
  const { typeName } = useCatalog();
  const { toast } = useToast();
  const onError = useErrorToast();
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState({});

  async function run() {
    setBusy(true);
    try {
      setData(await api(`/inventory/requests/${requestId}/suggestions`, { method: 'POST', body: {} }));
    } catch (x) {
      onError(x);
    } finally {
      setBusy(false);
    }
  }
  async function create(sj, l) {
    const key = `${sj.id}|${l.id}|${l.relation}`;
    try {
      const body = l.direction === 'out' ? { relation: l.relation, sourceId: sj.id, targetId: l.id } : { relation: l.relation, sourceId: l.id, targetId: sj.id };
      const res = await api('/repository/relationships', { method: 'POST', body });
      toast(res.routed ? t('repo.sentForApproval', { number: res.number ?? '' }) : t('repo.relationshipAdded'));
      setDone((d) => ({ ...d, [key]: true }));
    } catch (x) {
      onError(x);
    }
  }

  return (
    <section className="inv-sugg" aria-labelledby="inv-sugg-title">
      <header>
        <div>
          <h2 id="inv-sugg-title" className="inv-h2">{t('inv.sugg.title')}</h2>
          <p className="inv-hint">{t('inv.sugg.lede')}</p>
        </div>
        <Button variant="primary" disabled={busy} onClick={run}>
          <Icon name="compass" /> {busy ? t('inv.sugg.running') : data ? t('inv.sugg.again') : t('inv.sugg.run')}
        </Button>
      </header>
      {data && !data.aiUsed ? <div className="banner" data-tone="info"><p>{t(data.aiEnabled ? 'inv.sugg.aiFailed' : 'inv.sugg.noAi')}</p></div> : null}
      {data && data.subjects.length === 0 ? <Empty>{t('inv.sugg.nothingWritten')}</Empty> : null}
      {data ? (
        <div className="inv-sugg-grid">
          {data.subjects.map((sj) => (
            <article key={sj.id} className="inv-sugg-card">
              <header>
                <Link href={`/repository/${sj.id}`}><b>{loc(sj.name, sj.nameAr)}</b></Link>
                <Badge>{typeName(sj.typeKey)}</Badge>
              </header>
              <h4>{t('inv.sugg.links')}</h4>
              {sj.links.length === 0 ? <p className="inv-hint">{t('inv.sugg.noLinks')}</p> : (
                <ul>
                  {sj.links.map((l) => {
                    const key = `${sj.id}|${l.id}|${l.relation}`;
                    return (
                      <li key={key}>
                        <div>
                          <span className="inv-sugg-dir">{l.direction === 'out' ? t('inv.sugg.out') : t('inv.sugg.in')}</span> <Badge tone="accent">{t(`rel.${l.relation}`)}</Badge>{' '}
                          <Link href={`/repository/${l.id}`}>{loc(l.name, l.nameAr)}</Link> <small className="muted">{typeName(l.typeKey)}</small>
                          {l.reason ? <p className="inv-hint">{l.reason}</p> : null}
                        </div>
                        <Button size="sm" disabled={!!done[key]} onClick={() => create(sj, l)}>
                          {done[key] ? t('inv.sugg.created') : t('inv.sugg.create')}
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              )}
              <h4>{t('inv.sugg.viewpoints')}</h4>
              {sj.viewpoints.length === 0 ? <p className="inv-hint">{t('inv.sugg.noViews')}</p> : (
                <div className="inv-sugg-views">
                  {sj.viewpoints.map((v) => (
                    <Link key={v.key} href="/viewpoints" className="inv-chip-link" title={v.origin}>{loc(v.nameEn, v.nameAr)}</Link>
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      ) : null}
    </section>
  );
}
