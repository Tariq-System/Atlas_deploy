// @ts-nocheck
'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Badge, Button, Empty, ErrorBox, Icon, Loading, useErrorToast, useToast } from './ui';
import { api, useFetch } from '@/lib/api';
import { useMe } from '@/lib/me';
import { useI18n } from '@/i18n';

/**
 * The gaps of the viewpoints: which types are missing, who needs them, how to fix each one, and a button that asks the language
 * model to draft the missing objects. The drafts are shown for approval; the approved ones become one change set.
 */
export function ViewpointGaps({ onClose, onChanged }) {
  const { t, loc } = useI18n();
  const { can } = useMe();
  const { toast } = useToast();
  const onError = useErrorToast();
  const gaps = useFetch('/metamodel/viewpoint-gaps');
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState(null);
  const [picked, setPicked] = useState({});
  const [done, setDone] = useState(null);
  const rows = gaps.data ?? [];

  async function suggest() {
    setBusy(true);
    setDone(null);
    try {
      const r = await api('/metamodel/viewpoint-gaps/suggest', { method: 'POST', body: {} });
      setRes(r);
      setPicked(Object.fromEntries(r.suggestions.map((s) => [s.id, true])));
    } catch (e) {
      onError(e);
    } finally {
      setBusy(false);
    }
  }
  async function approve() {
    const items = res.suggestions.filter((s) => picked[s.id]);
    if (!items.length) return;
    setBusy(true);
    try {
      const r = await api('/metamodel/viewpoint-gaps/apply', { method: 'POST', body: { items } });
      setDone(r);
      setRes(null);
      toast(t('mm.gapSent', { n: r.count }));
      gaps.reload();
      onChanged?.();
    } catch (e) {
      onError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="bunyan-surface vp-gaps" aria-label={t('mm.gapsTitle')}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div>
          <h2 style={{ margin: 0 }}>{t('mm.gapsTitle')}</h2>
          <p className="small muted">{t('mm.gapsHow')}</p>
        </div>
        <div className="row">
          {can('changeset.create') && rows.length > 0 ? (
            <Button variant="primary" onClick={suggest} disabled={busy}>
              <Icon name="flow" /> {busy && !res ? t('mm.gapAiBusy') : t('mm.gapAi')}
            </Button>
          ) : null}
          <Button onClick={onClose}>{t('common.close')}</Button>
        </div>
      </div>
      <ErrorBox error={gaps.error} onRetry={gaps.reload} />
      {gaps.loading && !gaps.data ? <Loading /> : null}
      {done ? (
        <p role="status" className="bunyan-note">
          {t('mm.gapSent', { n: done.count })}{' '}
          <Link href={`/governance/change-sets/${done.changeSetId}`}>{done.number}</Link>
        </p>
      ) : null}

      {res ? (
        <div className="vp-gap-suggest">
          <h3>{t('mm.gapSuggestions', { n: res.suggestions.length })}</h3>
          {res.suggestions.length === 0 ? <Empty>{t('mm.gapNoSuggestions')}</Empty> : null}
          {res.suggestions.length ? (
            <>
              <ul className="stack-list">
                {res.suggestions.map((s) => (
                  <li key={s.id}>
                    <label className="row">
                      <input type="checkbox" checked={!!picked[s.id]} onChange={(e) => setPicked({ ...picked, [s.id]: e.target.checked })} />
                      <span>
                        <strong>{loc(s.name, s.nameAr)}</strong> <Badge>{loc(s.typeNameEn, s.typeNameAr)}</Badge>
                        <span className="small muted" style={{ display: 'block' }}>{s.description}</span>
                        <span className="small" style={{ display: 'block' }}>{s.reason}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              <div className="row">
                <Button variant="primary" onClick={approve} disabled={busy || !Object.values(picked).some(Boolean)}>
                  <Icon name="check" /> {t('mm.gapApprove', { n: Object.values(picked).filter(Boolean).length })}
                </Button>
                <Button onClick={() => setRes(null)}>{t('mm.gapDiscard')}</Button>
              </div>
              <p className="small muted">{t('mm.gapApproveNote')}</p>
            </>
          ) : null}
          {res.cannot.length ? (
            <>
              <h3>{t('mm.gapCannot', { n: res.cannot.length })}</h3>
              <ul className="stack-list">
                {res.cannot.map((c) => (
                  <li key={c.typeKey}>
                    <strong>{loc(c.typeNameEn, c.typeNameAr)}</strong> <span className="small muted">{c.reason}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
      ) : null}

      {gaps.data && rows.length === 0 && !done ? <Empty>{t('mm.gapNone')}</Empty> : null}
      {rows.length ? (
        <div className="table-scroll">
          <table className="data-table">
            <caption className="sr-only">{t('mm.gapsTitle')}</caption>
            <thead>
              <tr>
                <th scope="col">{t('mm.gapType')}</th>
                <th scope="col">{t('mm.gapNeededBy')}</th>
                <th scope="col">{t('mm.gapFix')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.typeKey}>
                  <td>
                    <strong>{loc(r.nameEn, r.nameAr)}</strong> <span className="small muted">{t(`layer.${r.layer}`)}</span>
                  </td>
                  <td>
                    <div className="pill-list">
                      {r.viewpoints.map((v) => (
                        <Badge key={v.key}>{loc(v.nameEn, v.nameAr)}</Badge>
                      ))}
                    </div>
                  </td>
                  <td>
                    {can('repo.write') ? (
                      <Link className="bunyan-btn" data-size="sm" href="/metamodel?new=object">
                        <Icon name="plus" /> {t('mm.gapAdd')}
                      </Link>
                    ) : (
                      <span className="small muted">{t('mm.gapAskOwner')}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
