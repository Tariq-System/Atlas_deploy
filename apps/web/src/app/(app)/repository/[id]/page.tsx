'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { Badge, Button, Dialog, ErrorBox, Icon, Loading, PageHead, useErrorToast, useToast } from '@/components/ui';
import { Person, RelationLabel, TypeBadge } from '@/components/common';
import { ObjectFormDialog, WriteResult, formatAttribute } from '@/components/ObjectForm';
import { RelationshipDialog } from '@/components/RelationshipDialog';
import { api, useFetch } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { useMe } from '@/lib/me';
import { useI18n } from '@/i18n';

export default function ObjectPage() {
  const { id } = useParams<{ id: string }>();
  const { t, loc, fmtDateTime, fmtNumber } = useI18n();
  const { can } = useMe();
  const { optionLabel, attrLabel } = useCatalog();
  const router = useRouter();
  const { toast } = useToast();
  const onError = useErrorToast();
  const obj = useFetch<any>(`/repository/objects/${id}`);
  const [editing, setEditing] = useState(false);
  const [relating, setRelating] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);

  if (obj.loading && !obj.data) return <Loading />;
  if (obj.error) return <ErrorBox error={obj.error} onRetry={obj.reload} />;
  const o = obj.data;
  if (!o) return null;
  const canWrite = can('repo.write');

  function done(r: WriteResult) {
    setEditing(false);
    setRelating(false);
    if (r.routed && r.changeSetId && !r.seq) router.push(`/governance/change-sets/${r.changeSetId}`);
    else obj.reload();
  }

  async function remove(kind: 'object' | 'relationship', targetId: string) {
    try {
      const res = await api<WriteResult>(kind === 'object' ? `/repository/objects/${targetId}` : `/repository/relationships/${targetId}`, { method: 'DELETE' });
      toast(res.routed ? t('repo.sentForApproval', { number: res.number ?? '' }) : t('repo.deleted'));
      setDeleting(false);
      setRemoving(null);
      if (res.routed && res.changeSetId) router.push(`/governance/change-sets/${res.changeSetId}`);
      else if (kind === 'object') router.push('/repository');
      else obj.reload();
    } catch (e) {
      onError(e);
    }
  }

  const relRow = (r: any, dir: 'out' | 'in') => (
    <li key={r.id}>
      <span className="small">{dir === 'out' ? t('repo.thisObject') : null}</span>
      <RelationLabel relation={r.relation} />
      <TypeBadge type={r.otherType} />
      <Link href={`/repository/${r.otherId}`}>{loc(r.otherName, r.otherNameAr)}</Link>
      {canWrite ? (
        <Button size="sm" variant="ghost" onClick={() => setRemoving(r.id)} aria-label={t('repo.removeRelationship')}>
          <Icon name="trash" />
        </Button>
      ) : null}
    </li>
  );

  return (
    <>
      <nav aria-label={t('common.breadcrumb')} className="small">
        <Link href="/repository">{t('repo.title')}</Link> / {o.type ? loc(o.type.nameEn, o.type.nameAr) : o.typeKey}
      </nav>
      <PageHead
        title={loc(o.name, o.nameAr)}
        lede={o.description ?? undefined}
        actions={
          canWrite ? (
            <>
              <Button variant="primary" onClick={() => setEditing(true)}>
                <Icon name="edit" /> {t('common.edit')}
              </Button>
              <Button onClick={() => setRelating(true)}>
                <Icon name="link" /> {t('repo.addRelationship')}
              </Button>
              <Button variant="danger" onClick={() => setDeleting(true)}>
                <Icon name="trash" /> {t('common.delete')}
              </Button>
            </>
          ) : null
        }
      />
      <div className="row" style={{ marginBottom: 'var(--space-4)' }}>
        <TypeBadge type={o.typeKey} />
        {o.status === 'retired' ? <Badge tone="warning">{t('status.retired')}</Badge> : null}
        <Badge>
          {t('repo.version')} {o.version}
        </Badge>
        {o.nameAr && o.name !== o.nameAr ? <span className="small">{loc(o.nameAr, o.name)}</span> : null}
      </div>

      {o.pendingChangeSets.length ? (
        <div className="banner" data-tone="info" role="note">
          <p>
            {t('repo.pendingNotice')}{' '}
            {o.pendingChangeSets.map((c: any) => (
              <Link key={c.id} href={`/governance/change-sets/${c.id}`} style={{ marginInlineEnd: 8 }}>
                #{c.number}
              </Link>
            ))}
          </p>
        </div>
      ) : null}

      <section className="section" aria-labelledby="h-attrs">
        <h2 id="h-attrs">{t('repo.attributes')}</h2>
        <div className="atlas-surface" data-pad="true">
          <dl className="kv">
            <dt>{t('repo.nameAr')}</dt>
            <dd>{o.nameAr ?? '—'}</dd>
            {o.type?.attributes.map((a: any) => (
              <FragmentRow key={a.key} label={attrLabel(a)} value={formatAttribute(a, o.attributes[a.key], t, optionLabel, fmtNumber)} />
            ))}
            <dt>{t('repo.updated')}</dt>
            <dd>{fmtDateTime(o.updatedAt)}</dd>
          </dl>
        </div>
      </section>

      <div className="grid-2 section">
        <section aria-labelledby="h-out">
          <h2 id="h-out" style={{ fontSize: 17, marginBottom: 12 }}>
            {t('repo.outgoing')}
          </h2>
          <div className="atlas-surface">{o.outgoing.length ? <ul className="rel-list">{o.outgoing.map((r: any) => relRow(r, 'out'))}</ul> : <div className="empty">{t('repo.noRelationships')}</div>}</div>
        </section>
        <section aria-labelledby="h-in">
          <h2 id="h-in" style={{ fontSize: 17, marginBottom: 12 }}>
            {t('repo.incoming')}
          </h2>
          <div className="atlas-surface">{o.incoming.length ? <ul className="rel-list">{o.incoming.map((r: any) => relRow(r, 'in'))}</ul> : <div className="empty">{t('repo.noRelationships')}</div>}</div>
        </section>
      </div>

      <section className="section" aria-labelledby="h-ver">
        <h2 id="h-ver">{t('repo.history')}</h2>
        <div className="atlas-surface table-scroll">
          <table className="data-table">
            <caption className="sr-only">{t('repo.history')}</caption>
            <thead>
              <tr>
                <th scope="col">{t('repo.version')}</th>
                <th scope="col">{t('repo.action')}</th>
                <th scope="col">{t('repo.changedBy')}</th>
                <th scope="col">{t('common.date')}</th>
                <th scope="col">{t('nav.changeSets')}</th>
              </tr>
            </thead>
            <tbody>
              {o.versions.map((v: any, i: number) => (
                <tr key={`${v.version}-${i}`}>
                  <td className="num">{v.version}</td>
                  <td>{t(`action.${v.action}`)}</td>
                  <td>
                    <Person name={v.changedByName} />
                  </td>
                  <td>{fmtDateTime(v.changedAt)}</td>
                  <td>{v.changeSetId ? <Link href={`/governance/change-sets/${v.changeSetId}`}>{t('common.open')}</Link> : <span className="muted">—</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {editing ? <ObjectFormDialog mode="edit" object={o} onClose={() => setEditing(false)} onDone={done} /> : null}
      {relating ? <RelationshipDialog objectId={o.id} onClose={() => setRelating(false)} onDone={done} /> : null}
      {deleting ? (
        <Dialog
          title={t('repo.deleteTitle')}
          onClose={() => setDeleting(false)}
          actions={
            <Button variant="danger" onClick={() => remove('object', o.id)}>
              {t('common.delete')}
            </Button>
          }
        >
          <p>{t('repo.deleteBody', { name: loc(o.name, o.nameAr), count: o.outgoing.length + o.incoming.length })}</p>
        </Dialog>
      ) : null}
      {removing ? (
        <Dialog
          title={t('repo.removeRelationship')}
          onClose={() => setRemoving(null)}
          actions={
            <Button variant="danger" onClick={() => remove('relationship', removing)}>
              {t('common.delete')}
            </Button>
          }
        >
          <p>{t('repo.removeRelationshipBody')}</p>
        </Dialog>
      ) : null}
    </>
  );
}

function FragmentRow({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </>
  );
}
