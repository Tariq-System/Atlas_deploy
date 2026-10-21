'use client';

import { useState } from 'react';
import { Badge, Button, Dialog, Empty, ErrorBox, Field, Icon, Loading, PageHead, Pager, useErrorToast, useToast } from '@/components/ui';
import { api, useFetch } from '@/lib/api';
import { useI18n } from '@/i18n';

const LIMIT = 50;

function download(filename: string, content: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function AuditPage() {
  const { t, fmtDateTime, fmtNumber } = useI18n();
  const { toast } = useToast();
  const onError = useErrorToast();
  const [filters, setFilters] = useState({ from: '', to: '', actor: '', action: '', result: '', q: '' });
  const [applied, setApplied] = useState(filters);
  const [offset, setOffset] = useState(0);
  const [detail, setDetail] = useState<any | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [verification, setVerification] = useState<any | null>(null);

  const params = new URLSearchParams({ limit: String(LIMIT), offset: String(offset) });
  for (const [k, v] of Object.entries(applied)) if (v) params.set(k, v);
  const log = useFetch<{ total: number; rows: any[] }>(`/admin/audit?${params}`);
  const actions = useFetch<string[]>('/admin/audit/actions');
  const initial = useFetch<any>('/admin/audit/verify');
  const state = verification ?? initial.data;

  async function verify() {
    setVerifying(true);
    try {
      setVerification(await api('/admin/audit/verify'));
    } catch (e) {
      onError(e);
    } finally {
      setVerifying(false);
    }
  }

  async function checkpoint() {
    try {
      const r = await api<any>('/admin/audit/checkpoints', { method: 'POST' });
      toast(t('audit.checkpointCreated', { n: r?.seq ?? '' }));
      setVerification(await api('/admin/audit/verify'));
    } catch (e) {
      onError(e);
    }
  }

  async function downloadCheckpoints() {
    try {
      const data = await api<any>('/admin/audit/checkpoints');
      download('atlas-audit-checkpoints.json', JSON.stringify(data, null, 2));
    } catch (e) {
      onError(e);
    }
  }
  async function downloadKey() {
    try {
      const data = await api<any>('/admin/audit/checkpoints');
      download('atlas-audit-public-key.pem', data.publicKeyPem, 'application/x-pem-file');
    } catch (e) {
      onError(e);
    }
  }

  const csvParams = new URLSearchParams();
  for (const [k, v] of Object.entries(applied)) if (v) csvParams.set(k, v);

  return (
    <>
      <PageHead eyebrow={t('nav.sec.admin')} title={t('audit.title')} lede={t('audit.lede')} />

      <section className="atlas-surface section" data-pad="true" aria-labelledby="h-chain">
        <div className="row-between">
          <h2 id="h-chain" style={{ fontSize: 17 }}>
            {t('audit.chainStatus')}
          </h2>
          {state ? <Badge tone={state.ok ? 'success' : 'danger'}>{state.ok ? t('audit.chainOk') : t('audit.chainBroken')}</Badge> : null}
        </div>
        {state ? (
          <>
            <p>
              {state.ok
                ? t('audit.verifiedUntil', { seq: fmtNumber(state.headSeq), time: fmtDateTime(state.verifiedAt), n: fmtNumber(state.entries) })
                : t('audit.brokenAt', { seq: state.firstBadSeq ?? '—', reason: t(`audit.reason.${state.reason ?? 'checkpoint_mismatch'}`) })}
            </p>
            <p className="small">
              {state.lastCheckpoint
                ? t('audit.lastCheckpoint', { seq: fmtNumber(state.lastCheckpoint.seq), time: fmtDateTime(state.lastCheckpoint.signedAt) })
                : t('audit.noCheckpoint')}
            </p>
          </>
        ) : (
          <Loading />
        )}
        <p className="small">{t('audit.checkpointHelp')}</p>
        <div className="row">
          <Button variant="primary" onClick={verify} disabled={verifying}>
            {t('audit.verifyNow')}
          </Button>
          <Button onClick={checkpoint}>{t('audit.takeCheckpoint')}</Button>
          <Button onClick={downloadCheckpoints}>
            <Icon name="download" /> {t('audit.downloadCheckpoints')}
          </Button>
          <Button onClick={downloadKey}>
            <Icon name="key" /> {t('audit.publicKey')}
          </Button>
        </div>
      </section>

      <details className="section" open>
        <summary style={{ cursor: 'pointer', fontWeight: 600, marginBottom: 12 }}>{t('audit.filters')}</summary>
        <form
          className="filter-bar"
          onSubmit={(e) => {
            e.preventDefault();
            setApplied(filters);
            setOffset(0);
          }}
        >
          <Field label={t('audit.from')}>{(id) => <input id={id} className="field" type="date" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} />}</Field>
          <Field label={t('audit.to')}>{(id) => <input id={id} className="field" type="date" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} />}</Field>
          <Field label={t('audit.actor')}>{(id) => <input id={id} className="field" value={filters.actor} onChange={(e) => setFilters({ ...filters, actor: e.target.value })} />}</Field>
          <Field label={t('audit.action')}>
            {(id) => (
              <select id={id} className="field" value={filters.action} onChange={(e) => setFilters({ ...filters, action: e.target.value })}>
                <option value="">{t('common.all')}</option>
                {(actions.data ?? []).map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label={t('audit.result')}>
            {(id) => (
              <select id={id} className="field" value={filters.result} onChange={(e) => setFilters({ ...filters, result: e.target.value })}>
                <option value="">{t('common.all')}</option>
                {['success', 'failure', 'denied'].map((r) => (
                  <option key={r} value={r}>
                    {t(`audit.result.${r}`)}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label={t('common.search')} hint={t('audit.searchHint')}>
            {(id) => <input id={id} className="field" type="search" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} />}
          </Field>
          <div className="row">
            <Button variant="primary" type="submit">
              {t('audit.apply')}
            </Button>
            <Button
              onClick={() => {
                const empty = { from: '', to: '', actor: '', action: '', result: '', q: '' };
                setFilters(empty);
                setApplied(empty);
                setOffset(0);
              }}
            >
              {t('audit.clear')}
            </Button>
            <a className="atlas-btn" href={`/api/proxy/admin/audit/export?${csvParams}`} download>
              <Icon name="download" /> CSV
            </a>
          </div>
        </form>
        <p className="small">{t('audit.csvHelp')}</p>
      </details>

      <ErrorBox error={log.error} onRetry={log.reload} />
      <div className="atlas-surface">
        {log.loading && !log.data ? <Loading /> : null}
        {log.data && log.data.rows.length === 0 ? <Empty>{t('common.noResults')}</Empty> : null}
        {log.data && log.data.rows.length > 0 ? (
          <div className="table-scroll">
            <table className="data-table audit-table">
              <caption className="sr-only">{t('audit.title')}</caption>
              <thead>
                <tr>
                  <th scope="col" className="num">
                    #
                  </th>
                  <th scope="col">{t('audit.time')}</th>
                  <th scope="col">{t('audit.actor')}</th>
                  <th scope="col">{t('audit.action')}</th>
                  <th scope="col">{t('audit.entity')}</th>
                  <th scope="col">{t('audit.result')}</th>
                  <th scope="col">
                    <span className="sr-only">{t('common.actions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {log.data.rows.map((r) => (
                  <tr key={r.seq}>
                    <td className="num mono">{r.seq}</td>
                    <td>{fmtDateTime(r.ts)}</td>
                    <td>{r.actor_name ?? '—'}</td>
                    <td className="mono">{r.action}</td>
                    <td>{r.entity_type ?? '—'}</td>
                    <td>
                      <Badge tone={r.result === 'success' ? 'success' : r.result === 'denied' ? 'warning' : 'danger'}>{t(`audit.result.${r.result}`)}</Badge>
                    </td>
                    <td>
                      <button type="button" className="link-btn" onClick={() => setDetail(r)}>
                        {t('audit.details')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {log.data ? <Pager total={log.data.total} offset={offset} limit={LIMIT} onChange={setOffset} /> : null}
      </div>

      {detail ? (
        <Dialog title={`${t('audit.entry')} #${detail.seq}`} wide onClose={() => setDetail(null)}>
          <dl className="kv">
            <dt>{t('audit.time')}</dt>
            <dd>{fmtDateTime(detail.ts)}</dd>
            <dt>{t('audit.actor')}</dt>
            <dd>{detail.actor_name ?? '—'}</dd>
            <dt>{t('audit.action')}</dt>
            <dd className="mono">{detail.action}</dd>
            <dt>{t('audit.entity')}</dt>
            <dd className="mono">
              {detail.entity_type ?? '—'} {detail.entity_id ?? ''}
            </dd>
            <dt>{t('audit.address')}</dt>
            <dd className="mono">{detail.ip ?? '—'}</dd>
            <dt>{t('audit.prevHash')}</dt>
            <dd className="mono">{detail.prev_hash}</dd>
            <dt>{t('audit.hash')}</dt>
            <dd className="mono">{detail.hash}</dd>
          </dl>
          <h3 style={{ margin: '12px 0 6px' }}>{t('audit.details')}</h3>
          <div className="code-box">{JSON.stringify(detail.details, null, 2)}</div>
        </Dialog>
      ) : null}
    </>
  );
}
