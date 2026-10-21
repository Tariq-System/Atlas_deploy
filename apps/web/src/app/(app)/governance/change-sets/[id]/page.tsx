'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { Badge, Button, ErrorBox, Field, Icon, Loading, PageHead, useErrorToast, useToast } from '@/components/ui';
import { Person, SourceBadge, StateBadge, TypeBadge } from '@/components/common';
import { AddItemMenu } from '@/components/ChangeSetItems';
import { api, useFetch } from '@/lib/api';
import { useMe } from '@/lib/me';
import { useI18n } from '@/i18n';

function ItemText({ item }: { item: any }) {
  const { t, loc } = useI18n();
  const name = (o: any) => (o ? loc(o.name, o.nameAr) : t('cs.newObject'));
  switch (item.op) {
    case 'create_object':
      return (
        <span>
          {t('cs.item.create_object')} <TypeBadge type={item.payload.typeKey} /> <strong>{loc(item.payload.name, item.payload.nameAr)}</strong>
        </span>
      );
    case 'update_object':
      return (
        <span>
          {t('cs.item.update_object')} <strong>{name(item.target)}</strong>
          <div className="small">
            {Object.keys(item.payload)
              .map((k) => (k === 'attributes' ? Object.entries(item.payload.attributes).map(([a, v]) => `${a} = ${String(v)}`).join('; ') : `${k} = ${String(item.payload[k])}`))
              .join('; ')}
          </div>
        </span>
      );
    case 'delete_object':
      return (
        <span>
          {t('cs.item.delete_object')} <strong>{name(item.target)}</strong>
        </span>
      );
    case 'create_relationship':
      return (
        <span>
          {t('cs.item.create_relationship')}{' '}
          <strong>{item.payload.sourceRef ? t('cs.itemRef', { n: item.payload.sourceRef }) : name(item.source)}</strong> — {t(`rel.${item.payload.relation}`)} →{' '}
          <strong>{item.payload.targetRef ? t('cs.itemRef', { n: item.payload.targetRef }) : name(item.other)}</strong>
        </span>
      );
    case 'delete_relationship':
      return (
        <span>
          {t('cs.item.delete_relationship')}{' '}
          {item.relationship ? (
            <>
              <strong>{loc(item.relationship.sourceName, item.relationship.sourceNameAr)}</strong> — {t(`rel.${item.relationship.relation}`)} → <strong>{loc(item.relationship.targetName, item.relationship.targetNameAr)}</strong>
            </>
          ) : null}
        </span>
      );
    default:
      return <span>{item.summary}</span>;
  }
}

export default function ChangeSetPage() {
  const { id } = useParams<{ id: string }>();
  const { t, loc, fmtDateTime } = useI18n();
  const { me } = useMe();
  const { toast } = useToast();
  const onError = useErrorToast();
  const cs = useFetch<any>(`/governance/change-sets/${id}`);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);

  if (cs.loading && !cs.data) return <Loading />;
  if (cs.error) return <ErrorBox error={cs.error} onRetry={cs.reload} />;
  const c = cs.data;
  if (!c) return null;
  const isAuthor = c.createdBy === me.id;
  const draft = c.status === 'draft';

  async function run(key: string) {
    setBusy(true);
    try {
      const r = await api<{ status: string }>(`/governance/change-sets/${id}/transition`, { method: 'POST', body: { transition: key, comment } });
      toast(t('cs.moved', { state: t(`state.${r.status}`) }));
      setComment('');
      cs.reload();
    } catch (e) {
      onError(e);
    } finally {
      setBusy(false);
    }
  }

  async function removeItem(itemId: string) {
    try {
      await api(`/governance/change-sets/${id}/items/${itemId}`, { method: 'DELETE' });
      cs.reload();
    } catch (e) {
      onError(e);
    }
  }

  const reasons: Record<string, string> = {};
  for (const tr of c.transitions) if (!tr.allowed && tr.reason) reasons[tr.key] = t(`reason.${tr.reason}`);
  const needsComment = c.transitions.some((tr: any) => tr.allowed && tr.needsComment);

  return (
    <>
      <nav aria-label={t('common.breadcrumb')} className="small">
        <Link href="/governance/change-sets">{t('cs.title')}</Link> / #{c.number}
      </nav>
      <PageHead
        eyebrow={`#${c.number}`}
        title={c.title}
        lede={c.description ?? undefined}
        actions={
          <>
            <StateBadge state={c.status} />
            <SourceBadge source={c.source} />
          </>
        }
      />
      <dl className="kv" style={{ marginBottom: 'var(--space-5)' }}>
        <dt>{t('cs.author')}</dt>
        <dd>
          <Person name={c.authorName} />
        </dd>
        <dt>{t('cs.workflow')}</dt>
        <dd>
          <Link href="/governance/workflows">{loc(c.workflow.en, c.workflow.ar)}</Link>
        </dd>
        <dt>{t('common.date')}</dt>
        <dd>{fmtDateTime(c.createdAt)}</dd>
        {c.appliedAt ? (
          <>
            <dt>{t('cs.appliedAt')}</dt>
            <dd>{fmtDateTime(c.appliedAt)}</dd>
          </>
        ) : null}
      </dl>

      <section className="section" aria-labelledby="h-flow">
        <h2 id="h-flow">{t('cs.progress')}</h2>
        <div className="flow" role="list">
          {c.workflow.states.map((s: any) => (
            <span key={s.key} role="listitem" className="state" data-current={s.key === c.status} data-final={!!s.final} aria-current={s.key === c.status ? 'step' : undefined}>
              {loc(s.en, s.ar)}
            </span>
          ))}
        </div>
      </section>

      <section className="section" aria-labelledby="h-items">
        <div className="row-between">
          <h2 id="h-items">{t('cs.items')}</h2>
          <Badge>{c.items.length}</Badge>
        </div>
        {c.items.length === 0 ? <div className="atlas-surface empty">{t('cs.noItems')}</div> : null}
        {c.items.length > 0 ? (
          <div className="atlas-surface table-scroll">
            <table className="data-table">
              <caption className="sr-only">{t('cs.items')}</caption>
              <thead>
                <tr>
                  <th scope="col">#</th>
                  <th scope="col">{t('cs.change')}</th>
                  <th scope="col">
                    <span className="sr-only">{t('common.actions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {c.items.map((i: any) => (
                  <tr key={i.id}>
                    <td className="mono">{i.seq}</td>
                    <td>
                      <ItemText item={i} />
                    </td>
                    <td>
                      {draft && isAuthor ? (
                        <Button size="sm" variant="ghost" onClick={() => removeItem(i.id)} aria-label={t('cs.removeItem')}>
                          <Icon name="trash" />
                        </Button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {draft && isAuthor ? (
          <div style={{ marginTop: 'var(--space-3)' }}>
            <AddItemMenu changeSetId={id} items={c.items} onAdded={cs.reload} />
          </div>
        ) : null}
      </section>

      {c.transitions.length ? (
        <section className="section" aria-labelledby="h-act">
          <h2 id="h-act">{t('cs.actions')}</h2>
          <div className="atlas-surface" data-pad="true">
            {needsComment || c.transitions.some((tr: any) => tr.allowed) ? (
              <Field label={t('cs.comment')} hint={t('cs.commentHint')}>
                {(fid) => <textarea id={fid} className="field" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={2000} />}
              </Field>
            ) : null}
            <div className="row" style={{ marginTop: 12 }}>
              {c.transitions.map((tr: any) => (
                <Button
                  key={tr.key}
                  variant={tr.action === 'approve' || tr.action === 'submit' || tr.action === 'apply' ? 'primary' : tr.action === 'reject' ? 'danger' : undefined}
                  disabled={!tr.allowed || busy || (tr.needsComment && !comment.trim())}
                  onClick={() => run(tr.key)}
                  title={reasons[tr.key]}
                >
                  {loc(tr.en, tr.ar)}
                </Button>
              ))}
            </div>
            {Object.keys(reasons).length ? (
              <ul className="small" style={{ marginTop: 12 }}>
                {c.transitions
                  .filter((tr: any) => !tr.allowed)
                  .map((tr: any) => (
                    <li key={tr.key}>
                      <strong>{loc(tr.en, tr.ar)}:</strong> {reasons[tr.key]}
                    </li>
                  ))}
              </ul>
            ) : null}
          </div>
        </section>
      ) : null}

      <section className="section" aria-labelledby="h-hist">
        <h2 id="h-hist">{t('cs.history')}</h2>
        {c.events.length === 0 ? (
          <p className="small">{t('cs.noEvents')}</p>
        ) : (
          <ol className="timeline">
            {c.events.map((e: any) => {
              const tr = c.workflow.transitions.find((x: any) => x.key === e.transition);
              return (
                <li key={e.id}>
                  <div>
                    <strong>{tr ? loc(tr.en, tr.ar) : e.transition}</strong> · <Person name={e.actorName} /> · <span className="small">{fmtDateTime(e.createdAt)}</span>
                  </div>
                  <div className="small">
                    <StateBadge state={e.fromState} /> → <StateBadge state={e.toState} />
                  </div>
                  {e.comment ? <p style={{ margin: '4px 0 0' }}>“{e.comment}”</p> : null}
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </>
  );
}
