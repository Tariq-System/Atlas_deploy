'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button, Empty, ErrorBox, Field, Icon, Loading, PageHead, Pager } from '@/components/ui';
import { TypeBadge } from '@/components/common';
import { ObjectFormDialog } from '@/components/ObjectForm';
import { useFetch } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { useMe } from '@/lib/me';
import { useI18n } from '@/i18n';

const LIMIT = 25;

export default function RepositoryPage() {
  const { t, loc, fmtDate } = useI18n();
  const { types, optionLabel, getType } = useCatalog();
  const { can } = useMe();
  const router = useRouter();
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [offset, setOffset] = useState(0);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => {
      setDebounced(q);
      setOffset(0);
    }, 250);
    return () => clearTimeout(id);
  }, [q]);

  const params = new URLSearchParams({ limit: String(LIMIT), offset: String(offset) });
  if (debounced) params.set('q', debounced);
  if (type) params.set('type', type);
  if (status) params.set('status', status);
  const list = useFetch<{ total: number; rows: any[] }>(`/repository/objects?${params}`);

  return (
    <>
      <PageHead
        eyebrow={t('nav.sec.architecture')}
        title={t('repo.title')}
        lede={t('repo.lede')}
        actions={
          can('repo.write') ? (
            <Button variant="primary" onClick={() => setCreating(true)}>
              <Icon name="plus" /> {t('repo.newObject')}
            </Button>
          ) : null
        }
      />
      <div className="filter-bar" role="search">
        <Field label={t('common.search')}>{(id) => <input id={id} className="field" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('repo.searchPlaceholder')} />}</Field>
        <Field label={t('repo.type')}>
          {(id) => (
            <select
              id={id}
              className="field"
              value={type}
              onChange={(e) => {
                setType(e.target.value);
                setOffset(0);
              }}
            >
              <option value="">{t('common.all')}</option>
              {types.map((x) => (
                <option key={x.key} value={x.key}>
                  {loc(x.nameEn, x.nameAr)} ({x.objectCount})
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label={t('repo.status')}>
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
              <option value="active">{t('status.active')}</option>
              <option value="retired">{t('status.retired')}</option>
            </select>
          )}
        </Field>
      </div>
      <ErrorBox error={list.error} onRetry={list.reload} />
      <div className="atlas-surface">
        {list.loading && !list.data ? (
          <Loading />
        ) : list.data && list.data.rows.length === 0 ? (
          <Empty>{t('repo.empty')}</Empty>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <caption className="sr-only">{t('repo.title')}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('repo.name')}</th>
                  <th scope="col">{t('repo.type')}</th>
                  <th scope="col">{t('attr.owner')}</th>
                  <th scope="col">{t('attr.lifecycle')}</th>
                  <th scope="col" className="num">
                    {t('repo.version')}
                  </th>
                  <th scope="col">{t('repo.updated')}</th>
                </tr>
              </thead>
              <tbody>
                {list.data?.rows.map((o) => {
                  const lifecycle = getType(o.typeKey)?.attributes.find((a) => a.key === 'lifecycle');
                  return (
                    <tr key={o.id}>
                      <td>
                        <Link href={`/repository/${o.id}`}>{loc(o.name, o.nameAr)}</Link>
                        {o.status === 'retired' ? <span className="small"> · {t('status.retired')}</span> : null}
                      </td>
                      <td>
                        <TypeBadge type={o.typeKey} />
                      </td>
                      <td>{o.attributes.owner ?? <span className="muted">—</span>}</td>
                      <td>{lifecycle && o.attributes.lifecycle ? optionLabel(lifecycle, o.attributes.lifecycle) : <span className="muted">—</span>}</td>
                      <td className="num">{o.version}</td>
                      <td>{fmtDate(o.updatedAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {list.data ? <Pager total={list.data.total} offset={offset} limit={LIMIT} onChange={setOffset} /> : null}
      </div>
      {creating ? (
        <ObjectFormDialog
          mode="create"
          onClose={() => setCreating(false)}
          onDone={(r) => {
            setCreating(false);
            if (r.routed && r.changeSetId) router.push(`/governance/change-sets/${r.changeSetId}`);
            else if (r.id) router.push(`/repository/${r.id}`);
            else list.reload();
          }}
        />
      ) : null}
    </>
  );
}
