'use client';
import { useState } from 'react';
import { Badge, Button, Loading } from './ui';
import { useCatalog } from '@/lib/catalog';
import { ObjectLink, RelationLabel, TypeBadge } from './common';
import { useFetch } from '@/lib/api';
import { useI18n } from '@/i18n';

/** Shapes returned by GET /governance/change-sets/:id/review. */
interface Slim {
  id: string;
  name: string;
  nameAr: string | null;
  typeKey: string;
  status?: string;
}
interface Item {
  id: string;
  seq: number;
  op: string;
  summary: string;
  target: Slim | null;
  typeKey: string | null;
  reasons: string[];
  changes: { field: string; before: unknown; after: unknown }[];
  relation: { relation: string; source: Slim | null; target: Slim | null; label: string | null } | null;
  warnings: string[];
  affected: { total: number; direct: number; byType: Record<string, number>; nodes: (Slim & { distance: number; relation: string; out: boolean })[] };
}
interface Review {
  purpose: string | null;
  source: string;
  author: { name: string; username: string };
  workflow: { en: string; ar: string };
  totals: { items: number; byOp: Record<string, number>; affected: number; affectedByType: Record<string, number> };
  items: Item[];
}

const SHOWN = 8;

function value(v: unknown): string {
  if (v === null || v === undefined || v === '') return '—';
  return typeof v === 'object' ? JSON.stringify(v) : String(v);
}

/**
 * What the person who decides needs before deciding: for every item the action, the reason the policy asks for review, what changes
 * (before and after), the relationship it draws or removes, and the systems around it that are affected.
 */
export function ChangeReview({ id }: { id: string }) {
  const { t, loc, fmtNumber } = useI18n();
  const { typeName } = useCatalog();
  const r = useFetch<Review>(`/governance/change-sets/${id}/review`);
  const [all, setAll] = useState(false);
  if (r.error) return <p className="small" role="alert">{t('approvals.previewFailed')}</p>;
  if (!r.data) return <Loading />;
  const d = r.data;
  const items = all ? d.items : d.items.slice(0, SHOWN);
  const fieldName = (f: string) => (f.startsWith('attributes.') ? f.slice('attributes.'.length) : t(`approvals.rv.field.${f}`));
  return (
    <div className="stack change-review">
      <h3 style={{ fontSize: 14 }}>{t('approvals.rv.title')}</h3>
      <div className="change-review-summary">
        {d.purpose ? (
          <p className="small">
            <strong>{t('approvals.purpose')}</strong>: {d.purpose}
          </p>
        ) : null}
        <p className="small">
          <strong>{t('approvals.rv.totals', { n: fmtNumber(d.totals.items), a: fmtNumber(d.totals.affected) })}</strong>
          {Object.keys(d.totals.byOp).length ? ' — ' + Object.entries(d.totals.byOp).map(([op, n]) => `${t(`approvals.rv.op.${op}`)} ${fmtNumber(n)}`).join('، ') : ''}
        </p>
        <p className="small muted">{t('approvals.rv.route', { who: d.author.name, flow: loc(d.workflow.en, d.workflow.ar) })}</p>
      </div>
      {items.length === 0 ? <p className="small muted">{t('approvals.noItems')}</p> : null}
      <ol className="change-review-items">
        {items.map((i, idx) => (
          <li key={i.id}>
            <details open={idx === 0}>
              <summary>
                <Badge tone={i.op.startsWith('delete') ? 'danger' : i.op.startsWith('create') ? 'success' : 'accent'}>{t(`approvals.rv.op.${i.op}`)}</Badge>{' '}
                <strong>{i.target ? loc(i.target.name, i.target.nameAr) : i.relation ? t(`approvals.rv.op.${i.op}`) : i.summary}</strong>
                {i.affected.total ? <span className="muted small"> · {t('approvals.rv.affectedN', { n: fmtNumber(i.affected.total) })}</span> : null}
              </summary>
              <div className="stack small" style={{ marginTop: 8 }}>
                <p>
                  <strong>{t('approvals.rv.what')}</strong>: {t(`approvals.rv.what.${i.op}`)} {i.typeKey ? <TypeBadge type={i.typeKey} /> : null}
                </p>
                <p>
                  <strong>{t('approvals.rv.why')}</strong>: {i.reasons.map((x) => t(`approvals.rv.reason.${x}`)).join(' ')}
                </p>
                {i.relation ? (
                  <p className="change-review-rel">
                    <strong>{t('approvals.rv.relation')}</strong>:{' '}
                    {i.relation.source ? <ObjectLink id={i.relation.source.id} name={i.relation.source.name} nameAr={i.relation.source.nameAr} /> : '—'}
                    {' ← '}
                    <RelationLabel relation={i.relation.relation} />
                    {' → '}
                    {i.relation.target ? <ObjectLink id={i.relation.target.id} name={i.relation.target.name} nameAr={i.relation.target.nameAr} /> : '—'}
                  </p>
                ) : null}
                {i.changes.length ? (
                  <div className="table-scroll">
                    <table className="change-review-table">
                      <thead>
                        <tr>
                          <th scope="col">{t('approvals.rv.field')}</th>
                          <th scope="col">{t('approvals.rv.before')}</th>
                          <th scope="col">{t('approvals.rv.after')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {i.changes.map((c) => (
                          <tr key={c.field}>
                            <th scope="row">{fieldName(c.field)}</th>
                            <td>{value(c.before)}</td>
                            <td>
                              <strong>{value(c.after)}</strong>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
                {i.warnings.map((w) => (
                  <p key={w} className="change-review-warning" role="note">
                    {t(`approvals.rv.warn.${w}`)}
                  </p>
                ))}
                <div>
                  <strong>{t('approvals.rv.affected', { n: fmtNumber(i.affected.total) })}</strong>
                  {i.affected.total === 0 ? (
                    <p className="muted">{t('approvals.rv.noneAffected')}</p>
                  ) : (
                    <>
                      <p className="muted">
                        {Object.entries(i.affected.byType)
                          .map(([k, n]) => `${typeName(k)} ${fmtNumber(n)}`)
                          .join('، ')}
                      </p>
                      <ul className="change-review-affected">
                        {i.affected.nodes.map((n) => (
                          <li key={n.id}>
                            <TypeBadge type={n.typeKey} /> <ObjectLink id={n.id} name={n.name} nameAr={n.nameAr} />{' '}
                            <span className="muted">
                              ({n.distance === 1 ? t('approvals.rv.direct') : t('approvals.rv.indirect')} · <RelationLabel relation={n.relation} />)
                            </span>
                          </li>
                        ))}
                      </ul>
                      {i.affected.total > i.affected.nodes.length ? <p className="muted">{t('approvals.rv.moreAffected', { n: fmtNumber(i.affected.total - i.affected.nodes.length) })}</p> : null}
                    </>
                  )}
                </div>
              </div>
            </details>
          </li>
        ))}
      </ol>
      {d.items.length > SHOWN ? (
        <Button variant="ghost" size="sm" onClick={() => setAll(!all)}>
          {all ? t('approvals.rv.fewer') : t('approvals.rv.showAll', { n: d.items.length - SHOWN })}
        </Button>
      ) : null}
    </div>
  );
}
