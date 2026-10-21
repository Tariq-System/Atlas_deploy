'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button, Dialog, Empty, ErrorBox, Field, Icon, Loading, PageHead, Pager, useErrorToast } from '@/components/ui';
import { Person, SourceBadge, StateBadge } from '@/components/common';
import { api, useFetch } from '@/lib/api';
import { useMe } from '@/lib/me';
import { useI18n } from '@/i18n';

const LIMIT = 25;
const STATES = ['draft', 'in_review', 'review_1', 'review_2', 'impact_assessment', 'approved', 'applied', 'rejected', 'withdrawn'];

export default function ChangeSetsPage() {
  const { t, fmtDateTime } = useI18n();
  const { can } = useMe();
  const router = useRouter();
  const onError = useErrorToast();
  const [status, setStatus] = useState('');
  const [source, setSource] = useState('');
  const [mine, setMine] = useState(false);
  const [offset, setOffset] = useState(0);
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const params = new URLSearchParams({ limit: String(LIMIT), offset: String(offset) });
  if (status) params.set('status', status);
  if (source) params.set('source', source);
  if (mine) params.set('mine', 'true');
  const list = useFetch<{ total: number; rows: any[] }>(`/governance/change-sets?${params}`);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    try {
      const r = await api<{ id: string }>('/governance/change-sets', { method: 'POST', body: { title, description } });
      router.push(`/governance/change-sets/${r.id}`);
    } catch (err) {
      onError(err);
    }
  }

  return (
    <>
      <PageHead
        eyebrow={t('nav.sec.governance')}
        title={t('cs.title')}
        lede={t('cs.lede')}
        actions={
          can('changeset.create') ? (
            <Button variant="primary" onClick={() => setCreating(true)}>
              <Icon name="plus" /> {t('cs.new')}
            </Button>
          ) : null
        }
      />
      <div className="filter-bar">
        <Field label={t('cs.status')}>
          {(id) => (
            <select
              id={id}
              className="field"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setOffset(0);
              }}
            >
              <option value="">{t('common.all')}</option>
              {STATES.map((s) => (
                <option key={s} value={s}>
                  {t(`state.${s}`)}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label={t('cs.source')}>
          {(id) => (
            <select
              id={id}
              className="field"
              value={source}
              onChange={(e) => {
                setSource(e.target.value);
                setOffset(0);
              }}
            >
              <option value="">{t('common.all')}</option>
              {['user', 'import', 'ai', 'questionnaire'].map((s) => (
                <option key={s} value={s}>
                  {t(`source.${s}`)}
                </option>
              ))}
            </select>
          )}
        </Field>
        <label className="check">
          <input
            type="checkbox"
            checked={mine}
            onChange={(e) => {
              setMine(e.target.checked);
              setOffset(0);
            }}
          />
          {t('cs.onlyMine')}
        </label>
      </div>
      <ErrorBox error={list.error} onRetry={list.reload} />
      <div className="atlas-surface">
        {list.loading && !list.data ? <Loading /> : null}
        {list.data && list.data.rows.length === 0 ? <Empty>{t('cs.empty')}</Empty> : null}
        {list.data && list.data.rows.length > 0 ? (
          <div className="table-scroll">
            <table className="data-table">
              <caption className="sr-only">{t('cs.title')}</caption>
              <thead>
                <tr>
                  <th scope="col">#</th>
                  <th scope="col">{t('cs.name')}</th>
                  <th scope="col">{t('cs.status')}</th>
                  <th scope="col">{t('cs.source')}</th>
                  <th scope="col">{t('cs.author')}</th>
                  <th scope="col" className="num">
                    {t('cs.items')}
                  </th>
                  <th scope="col">{t('common.date')}</th>
                </tr>
              </thead>
              <tbody>
                {list.data.rows.map((c) => (
                  <tr key={c.id}>
                    <td className="mono">{c.number}</td>
                    <td>
                      <Link href={`/governance/change-sets/${c.id}`}>{c.title}</Link>
                    </td>
                    <td>
                      <StateBadge state={c.status} />
                    </td>
                    <td>
                      <SourceBadge source={c.source} />
                    </td>
                    <td>
                      <Person name={c.authorName} />
                    </td>
                    <td className="num">{c.itemCount}</td>
                    <td>{fmtDateTime(c.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {list.data ? <Pager total={list.data.total} offset={offset} limit={LIMIT} onChange={setOffset} /> : null}
      </div>
      {creating ? (
        <Dialog
          title={t('cs.new')}
          onClose={() => setCreating(false)}
          actions={
            <button type="submit" form="cs-form" className="atlas-btn" data-variant="primary" disabled={!title.trim()}>
              {t('common.create')}
            </button>
          }
        >
          <form id="cs-form" className="stack" onSubmit={create} noValidate>
            <p className="small">{t('cs.newHelp')}</p>
            <Field label={t('cs.name')}>{(id) => <input id={id} className="field" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} />}</Field>
            <Field label={t('repo.description')}>{(id) => <textarea id={id} className="field" value={description} onChange={(e) => setDescription(e.target.value)} />}</Field>
          </form>
        </Dialog>
      ) : null}
    </>
  );
}
