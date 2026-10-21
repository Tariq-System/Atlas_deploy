'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button, Dialog, Empty, ErrorBox, Field, Icon, Loading, PageHead, useErrorToast } from '@/components/ui';
import { Person } from '@/components/common';
import { api, useFetch } from '@/lib/api';
import { useMe } from '@/lib/me';
import { useI18n } from '@/i18n';

export default function DiagramsPage() {
  const { t, loc, fmtDateTime } = useI18n();
  const { can } = useMe();
  const router = useRouter();
  const onError = useErrorToast();
  const list = useFetch<any[]>('/diagrams');
  const viewpoints = useFetch<any[]>('/metamodel/viewpoints');
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [viewpoint, setViewpoint] = useState('');

  async function create(e: React.FormEvent) {
    e.preventDefault();
    try {
      const r = await api<{ id: string }>('/diagrams', { method: 'POST', body: { name, viewpointKey: viewpoint || undefined } });
      router.push(`/diagrams/${r.id}`);
    } catch (err) {
      onError(err);
    }
  }

  return (
    <>
      <PageHead
        eyebrow={t('nav.sec.architecture')}
        title={t('diag.title')}
        lede={t('diag.lede')}
        actions={
          can('diagram.write') ? (
            <Button variant="primary" onClick={() => setCreating(true)}>
              <Icon name="plus" /> {t('diag.new')}
            </Button>
          ) : null
        }
      />
      <ErrorBox error={list.error} onRetry={list.reload} />
      <div className="atlas-surface table-scroll">
        {list.loading && !list.data ? <Loading /> : null}
        {list.data && list.data.length === 0 ? <Empty>{t('diag.empty')}</Empty> : null}
        {list.data && list.data.length > 0 ? (
          <table className="data-table">
            <caption className="sr-only">{t('diag.title')}</caption>
            <thead>
              <tr>
                <th scope="col">{t('diag.name')}</th>
                <th scope="col">{t('mm.viewpoint')}</th>
                <th scope="col" className="num">
                  {t('diag.nodes')}
                </th>
                <th scope="col" className="num">
                  {t('diag.edges')}
                </th>
                <th scope="col" className="num">
                  {t('repo.version')}
                </th>
                <th scope="col">{t('repo.updated')}</th>
                <th scope="col">{t('repo.changedBy')}</th>
              </tr>
            </thead>
            <tbody>
              {list.data.map((d) => {
                const vp = viewpoints.data?.find((v) => v.key === d.viewpointKey);
                return (
                  <tr key={d.id}>
                    <td>
                      <Link href={`/diagrams/${d.id}`}>{d.name}</Link>
                      {d.description ? <div className="small">{d.description}</div> : null}
                    </td>
                    <td>{vp ? loc(vp.nameEn, vp.nameAr) : <span className="muted">—</span>}</td>
                    <td className="num">{d.nodeCount}</td>
                    <td className="num">{d.edgeCount}</td>
                    <td className="num">{d.version}</td>
                    <td>{fmtDateTime(d.updatedAt)}</td>
                    <td>
                      <Person name={d.updatedByName} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : null}
      </div>
      {creating ? (
        <Dialog
          title={t('diag.new')}
          onClose={() => setCreating(false)}
          actions={
            <button type="submit" form="diagram-form" className="atlas-btn" data-variant="primary" disabled={!name.trim()}>
              {t('common.create')}
            </button>
          }
        >
          <form id="diagram-form" className="stack" onSubmit={create} noValidate>
            <Field label={t('diag.name')}>{(id) => <input id={id} className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={200} />}</Field>
            <Field label={t('mm.viewpoint')} hint={t('diag.viewpointHint')}>
              {(id) => (
                <select id={id} className="field" value={viewpoint} onChange={(e) => setViewpoint(e.target.value)}>
                  <option value="">—</option>
                  {(viewpoints.data ?? []).map((v) => (
                    <option key={v.key} value={v.key}>
                      {loc(v.nameEn, v.nameAr)}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          </form>
        </Dialog>
      ) : null}
    </>
  );
}
