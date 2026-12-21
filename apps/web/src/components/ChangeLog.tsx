// @ts-nocheck
'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Badge, Empty, ErrorBox, Field, Loading, Pager } from './ui';
import { Person, SourceBadge } from './common';
import { useFetch } from '@/lib/api';
import { useI18n } from '@/i18n';

const LIMIT = 25;
const TONE = { applied: 'success', pending: 'warning', failed: 'danger', denied: 'danger' };

/** One line for a value of the change: short text, or the count of a list. */
function show(v) {
  if (v === null || v === undefined || v === '') return '—';
  if (Array.isArray(v)) return `${v.length}`;
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

/** The change log: every action that changed the system, with a unique number, title, status, source, writer, what changed and the date. */
export function ChangeLog() {
  const { t, loc, fmtDateTime } = useI18n();
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [status, setStatus] = useState('');
  const [source, setSource] = useState('');
  const [offset, setOffset] = useState(0);
  const [open, setOpen] = useState(null);
  useEffect(() => {
    const id = setTimeout(() => {
      setDebounced(q);
      setOffset(0);
    }, 250);
    return () => clearTimeout(id);
  }, [q]);
  const params = new URLSearchParams({ limit: String(LIMIT), offset: String(offset) });
  if (debounced) params.set('q', debounced);
  if (status) params.set('status', status);
  if (source) params.set('source', source);
  const list = useFetch(`/governance/change-log?${params}`);

  return (
    <>
      <p className="muted">{t('cl.lede')}</p>
      <div className="filter-bar" role="search">
        <Field label={t('common.search')}>
          {(id) => <input id={id} className="field" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('cl.search')} />}
        </Field>
        <Field label={t('cs.status')}>
          {(id) => (
            <select id={id} className="field" value={status} onChange={(e) => { setStatus(e.target.value); setOffset(0); }}>
              <option value="">{t('common.all')}</option>
              {['applied', 'pending', 'failed', 'denied'].map((s) => (
                <option key={s} value={s}>{t(`cl.status.${s}`)}</option>
              ))}
            </select>
          )}
        </Field>
        <Field label={t('cs.source')}>
          {(id) => (
            <select id={id} className="field" value={source} onChange={(e) => { setSource(e.target.value); setOffset(0); }}>
              <option value="">{t('common.all')}</option>
              {['user', 'ai', 'import', 'questionnaire', 'system'].map((s) => (
                <option key={s} value={s}>{t(`source.${s}`)}</option>
              ))}
            </select>
          )}
        </Field>
      </div>
      <ErrorBox error={list.error} onRetry={list.reload} />
      <div className="bunyan-surface">
        {list.loading && !list.data ? <Loading /> : list.data && list.data.rows.length === 0 ? <Empty>{t('common.noResults')}</Empty> : (
          <div className="table-scroll">
            <table className="data-table">
              <caption className="sr-only">{t('cl.title')}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('cl.number')}</th>
                  <th scope="col">{t('cl.what')}</th>
                  <th scope="col">{t('cs.status')}</th>
                  <th scope="col">{t('cs.source')}</th>
                  <th scope="col">{t('cl.author')}</th>
                  <th scope="col">{t('cl.changes')}</th>
                  <th scope="col">{t('common.date')}</th>
                </tr>
              </thead>
              <tbody>
                {list.data?.rows.map((r) => (
                  <tr key={r.id}>
                    <td><code>{r.code}</code></td>
                    <td>{loc(r.titleEn, r.title)}</td>
                    <td><Badge tone={TONE[r.status]}>{t(`cl.status.${r.status}`)}</Badge></td>
                    <td><SourceBadge source={r.source} /></td>
                    <td>{r.authorName ?? <span className="muted">{t('source.system')}</span>}</td>
                    <td>
                      <button type="button" className="link-btn" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? null : r.id)}>
                        {t('cl.show', { n: Object.keys(r.changes ?? {}).length })}
                      </button>
                      {open === r.id ? (
                        <dl className="cl-changes">
                          {Object.entries(r.changes ?? {}).map(([k, v]) => (
                            <div key={k}>
                              <dt>{k}</dt>
                              <dd>{show(v)}</dd>
                            </div>
                          ))}
                          {r.entityType === 'object' && r.entityId ? (
                            <div><dt>→</dt><dd><Link href={`/repository/${r.entityId}`}>{t('cl.open')}</Link></dd></div>
                          ) : null}
                          {r.entityType === 'change_set' && r.entityId ? (
                            <div><dt>→</dt><dd><Link href={`/governance/change-sets/${r.entityId}`}>{t('cl.open')}</Link></dd></div>
                          ) : null}
                        </dl>
                      ) : null}
                    </td>
                    <td>{fmtDateTime(r.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {list.data ? <Pager total={list.data.total} offset={offset} limit={LIMIT} onChange={setOffset} /> : null}
      </div>
    </>
  );
}
