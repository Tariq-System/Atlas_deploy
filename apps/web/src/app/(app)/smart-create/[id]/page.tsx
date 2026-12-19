// @ts-nocheck
'use client';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { DeleteProposalDialog } from '@/components/DeleteProposal';
import { ProposalNotice } from '@/components/ProposalNotice';
import { Badge, Button, Dialog, ErrorBox, Field, Icon, Loading, Metric, PageHead, useErrorToast } from '@/components/ui';
import { api, useFetch } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { useI18n } from '@/i18n';

const KINDS = ['object', 'relationship', 'placement', 'viewpoint', 'component', 'template', 'diagram', 'impact', 'roadmap', 'governance', 'decision'];
const RELATIONS = ['serving', 'realization', 'assignment', 'access', 'flow', 'triggering', 'association', 'aggregation', 'composition', 'specialization', 'influence'];
const LONG = ['description', 'summary', 'context', 'decision', 'rationale', 'consequences', 'tradeoffs'];
const EDIT_FIELDS = {
  object: ['typeKey', 'name', 'nameAr', 'description'],
  relationship: ['relation', 'label'],
  diagram: ['name'],
  impact: ['summary'],
  roadmap: ['title', 'titleAr', 'date', 'description'],
  governance: ['changeSetTitle', 'workflowKey'],
  decision: ['title', 'context', 'decision', 'rationale', 'consequences', 'tradeoffs', 'revisitDate'],
};
const OWN_ISSUES = ['duplicate_in_proposal', 'dangling_reference', 'viewpoint_not_covered', 'component_not_covered', 'date_in_past', 'date_before_predecessor', 'chain_cycle'];
const STATUS_TONE = { pending: 'info', accepted: 'success', rejected: 'danger' };

export default function ProposalPage() {
  const { id } = useParams();
  const { t, loc, fmtNumber, fmtDate } = useI18n();
  const { typeName, types } = useCatalog();
  const onError = useErrorToast();
  const q = useFetch(`/smart-create/proposals/${id}`);
  const [busy, setBusy] = useState('');
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState({});

  const p = q.data;
  const [removing, setRemoving] = useState(false);
  const router = useRouter();
  const run = async (key, fn) => {
    setBusy(key);
    try {
      q.setData(await fn());
    } catch (e) {
      onError(e);
    } finally {
      setBusy('');
    }
  };
  const base = `/smart-create/proposals/${id}`;
  const decide = (item, status) => run(item.id, () => api(`${base}/items/${item.id}`, { method: 'PATCH', body: { status } }));
  const issueText = (code) => (OWN_ISSUES.includes(code) ? t(`sc.issue.${code}`) : t(`err.${code}`));

  if (q.loading && !p) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} onRetry={q.reload} />;
  if (!p) return null;

  const objectName = (ref) => {
    const o = p.items.find((i) => i.kind === 'object' && i.id === ref);
    if (o) return loc(o.data.name, o.data.nameAr);
    const r = p.refNames.find((x) => x.id === ref);
    return r ? loc(r.name, r.nameAr) : '?';
  };
  const label = (kind, key) => {
    const l = p.labels[`${kind}:${key}`];
    return l ? loc(l.en, l.ar) : key;
  };

  const summary = (it) => {
    const d = it.data;
    switch (it.kind) {
      case 'object':
        return (
          <>
            <Badge>{typeName(d.typeKey)}</Badge> <strong>{loc(d.name, d.nameAr)}</strong>{' '}
            {d.existingId ? (
              <>
                <Badge tone="info">{t('sc.reuse')}</Badge> <Link href={`/repository/${d.existingId}`}>{t('sc.open')}</Link>
              </>
            ) : (
              <Badge tone="success">{t('sc.new')}</Badge>
            )}
            {d.description ? <p className="small">{d.description}</p> : null}
          </>
        );
      case 'relationship':
        return (
          <strong>
            {objectName(d.source)} <Badge>{t(`rel.${d.relation}`)}</Badge> {objectName(d.target)}
          </strong>
        );
      case 'placement':
        return (
          <>
            {d.capability ? <p>{t('sc.placement.capability', { name: objectName(d.capability) })}</p> : null}
            {d.process ? <p>{t('sc.placement.process', { name: objectName(d.process) })}</p> : null}
          </>
        );
      case 'viewpoint':
      case 'component':
      case 'template':
        return <strong>{label(it.kind, d.key)}</strong>;
      case 'diagram':
        return <strong>{d.name}</strong>;
      case 'impact':
        return (
          <>
            <p>{d.summary}</p>
            {d.affected?.length ? (
              <p className="small">
                {t('sc.impact.affected')}{' '}
                {d.affected.map((a) => (
                  <span key={a.id}>
                    <Link href={`/repository/${a.id}`}>{loc(a.name, a.nameAr)}</Link> ({t('sc.impact.links', { n: fmtNumber(a.links) })}){' '}
                  </span>
                ))}
              </p>
            ) : null}
          </>
        );
      case 'roadmap': {
        const before = d.after ? p.items.find((x) => x.id === d.after) : null;
        return (
          <>
            <strong>{loc(d.title, d.titleAr)}</strong> <Badge>{d.date ? fmtDate(d.date) : '-'}</Badge>
            {before ? <p className="small">{t('sc.roadmap.after', { name: loc(before.data.title, before.data.titleAr) })}</p> : <p className="small">{t('sc.roadmap.first')}</p>}
            {d.description ? <p className="small">{d.description}</p> : null}
          </>
        );
      }
      case 'governance':
        return (
          <>
            <strong>{d.changeSetTitle}</strong>
            <p className="small">{t('sc.gov.workflow', { key: d.workflowKey })}</p>
            <p className="small">
              {t('sc.gov.roles', { roles: d.approverRoles.map((r) => t(`role.${r}`)).join('، ') })}{' '}
              {p.governance.approvers.length ? t('sc.gov.people', { names: p.governance.approvers.map((a) => a.name).join('، ') }) : t('sc.gov.nobody')}
            </p>
            <p className="small">{t('sc.gov.separate')}</p>
          </>
        );
      case 'decision':
        return (
          <>
            <strong>{d.title}</strong>
            <p className="small">{d.decision}</p>
            {d.options?.length ? <p className="small">{t('sc.decision.options', { names: d.options.map((o) => o.name).join('، ') })}</p> : null}
          </>
        );
      default:
        return null;
    }
  };

  const startEdit = (it) => {
    const fields = EDIT_FIELDS[it.kind] ?? [];
    const start = Object.fromEntries(fields.map((f) => [f, it.data[f] ?? '']));
    // a relationship is chosen among what the metamodel allows, as written (f:) or turned around (r:)
    if (it.kind === 'relationship') start.relation = `f:${it.data.relation}`;
    setDraft(start);
    setEditing(it);
  };
  const saveEdit = async () => {
    const it = editing;
    setEditing(null);
    let data = draft;
    if (it.kind === 'relationship') {
      const [dir, rel] = String(draft.relation).split(':');
      data = { relation: rel, label: draft.label ?? '', ...(dir === 'r' ? { reverse: true } : {}) };
    }
    await run(it.id, () => api(`${base}/items/${it.id}`, { method: 'PATCH', body: { data } }));
  };
  const fieldInput = (k, id) => {
    const value = draft[k] ?? '';
    const onChange = (e) => setDraft({ ...draft, [k]: e.target.value });
    if (k === 'typeKey')
      return (
        <select id={id} className="field" value={value} onChange={onChange}>
          {types.map((x) => (
            <option key={x.key} value={x.key}>
              {typeName(x.key)}
            </option>
          ))}
        </select>
      );
    if (k === 'relation' && editing?.kind === 'relationship') {
      const a = editing.allowed ?? { forward: [], reverse: [] };
      const current = editing.data.relation;
      return (
        <>
          <select id={id} className="field" value={value} onChange={onChange}>
            {!a.forward.includes(current) ? <option value={`f:${current}`}>{`${t(`rel.${current}`)} — ${t('sc.rel.notAllowed')}`}</option> : null}
            {a.forward.map((r) => (
              <option key={`f${r}`} value={`f:${r}`}>
                {t(`rel.${r}`)}
              </option>
            ))}
            {a.reverse.map((r) => (
              <option key={`r${r}`} value={`r:${r}`}>
                {`${t(`rel.${r}`)} — ${t('sc.rel.reversed')}`}
              </option>
            ))}
          </select>
          {a.forward.length + a.reverse.length === 0 ? <p className="small" role="note">{t('sc.rel.noneAllowed')}</p> : <p className="small">{t('sc.rel.allowedHint')}</p>}
        </>
      );
    }
    if (k === 'relation')
      return (
        <select id={id} className="field" value={value} onChange={onChange}>
          {RELATIONS.map((r) => (
            <option key={r} value={r}>
              {t(`rel.${r}`)}
            </option>
          ))}
        </select>
      );
    if (LONG.includes(k)) return <textarea id={id} className="field" value={value} onChange={onChange} rows={4} maxLength={2000} />;
    if (k === 'date' || k === 'revisitDate') return <input id={id} className="field" value={value} onChange={onChange} type="date" />;
    return <input id={id} className="field" value={value} onChange={onChange} maxLength={200} />;
  };

  const pr = p.progress;
  const draftMode = p.status === 'draft';
  const canEdit = p.canEdit;
  const pending = p.items.filter((i) => i.status === 'pending').length;

  return (
    <>
      <PageHead
        eyebrow={t('sc.title')}
        title={t('sc.review.title', { n: fmtNumber(p.number), title: p.title })}
        lede={t('sc.review.lede')}
        actions={
          <Link href="/smart-create" className="bunyan-btn">
            {t('sc.back')}
          </Link>
        }
      />
      <ProposalNotice />

      <div className="metrics" role="group" aria-label={t('sc.progress.label')}>
        <Metric label={t('sc.progress.total')} value={fmtNumber(pr.total)} />
        <Metric label={t('sc.progress.pending')} value={fmtNumber(pending)} tone={pending ? 'warning' : undefined} />
        <Metric label={t('sc.progress.accepted')} value={fmtNumber(pr.accepted)} />
        <Metric label={t('sc.progress.rejected')} value={fmtNumber(pr.rejected)} />
        <Metric label={t('sc.progress.invalid')} value={fmtNumber(pr.invalid)} tone={pr.invalid ? 'danger' : undefined} />
      </div>

      <section className="section" aria-label={t('sc.now.title')}>
        <div className="sc-now" data-tone={p.status === 'applied' ? 'success' : p.status === 'draft' && !canEdit ? 'info' : 'warning'} role="status">
          <div className="sc-now-head">
            <h2>{t('sc.now.title')}</h2>
            {draftMode && pr.total > 0 ? (
              <span className="sc-now-count">{t('sc.now.decided', { done: fmtNumber(pr.total - pending), total: fmtNumber(pr.total) })}</span>
            ) : null}
          </div>
          {draftMode && pr.total > 0 ? (
            <div className="sc-now-bar" role="progressbar" aria-valuemin={0} aria-valuemax={pr.total} aria-valuenow={pr.total - pending} aria-label={t('sc.progress.label')}>
              <span style={{ width: `${Math.round(((pr.total - pending) / pr.total) * 100)}%` }} />
            </div>
          ) : null}
          <p className="sc-now-msg">
            {p.status === 'draft'
              ? canEdit
                ? pending
                  ? t('sc.now.author.pending', { n: fmtNumber(pending), invalid: fmtNumber(p.items.filter((i) => i.status === 'pending' && !i.valid).length) })
                  : t('sc.now.author.ready', { roles: p.governance.approverRoles.map((r) => t(`role.${r}`)).join('، ') })
                : t('sc.now.other', { name: p.createdByName })
              : p.status === 'submitted'
                ? t('sc.now.submitted', { n: fmtNumber(p.changeSet?.number ?? 0), roles: p.governance.approverRoles.map((r) => t(`role.${r}`)).join('، ') })
                : p.status === 'applied'
                  ? t('sc.now.applied')
                  : t('sc.now.discarded')}
          </p>
          {draftMode && canEdit && pending > 0 ? (
            <div className="sc-now-list">
              <p className="small sc-now-hint">{t('sc.now.where')}</p>
              {KINDS.map((kind) => {
                const open = p.items.filter((i) => i.kind === kind && i.status === 'pending');
                if (!open.length) return null;
                const bad = open.filter((i) => !i.valid).length;
                return (
                  <div key={kind} className="sc-now-group">
                    <h3>
                      {t(`sc.kind.${kind}`)} <span className="sc-now-n">{fmtNumber(open.length)}</span>
                      {bad ? <span className="sc-now-n sc-now-n-bad">{t('sc.now.badCount', { n: fmtNumber(bad) })}</span> : null}
                    </h3>
                    <ul className="sc-now-chips">
                      {open.map((i) => {
                        const d = i.data;
                        const label =
                          i.kind === 'relationship'
                            ? `${objectName(d.source)} ‹${t(`rel.${d.relation}`)}› ${objectName(d.target)}`
                            : i.kind === 'object'
                              ? loc(d.name, d.nameAr)
                              : d.name ?? d.title ?? t(`sc.kind.${i.kind}`);
                        return (
                          <li key={i.id}>
                            <a href={`#sc-i-${i.id}`} className="sc-now-chip" data-ok={i.valid ? 'yes' : 'no'}>
                              <span className="sc-now-dot" aria-hidden="true" />
                              <span className="sc-now-label">{label}</span>
                              <span className="sc-now-state">{i.valid ? t('sc.now.chipValid') : t('sc.now.chipInvalid')}</span>
                            </a>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>
      </section>

      <section className="section sc-stages" aria-label={t('sc.stages.title')}>
        <h2>{t('sc.stages.title')}</h2>
        <ol className="sc-stage-list">
          <li data-state={p.status === 'draft' ? 'current' : 'done'}>
            <strong>{t('sc.stage1.title')}</strong>
            <p className="small">{t('sc.stage1.body', { name: p.createdByName })}</p>
          </li>
          <li data-state={p.status === 'draft' ? 'next' : p.status === 'submitted' ? 'current' : 'done'}>
            <strong>{t('sc.stage2.title')}</strong>
            <p className="small">
              {t('sc.stage2.body', { roles: p.governance.approverRoles.map((r) => t(`role.${r}`)).join('، ') })}{' '}
              {p.governance.approvers.length ? t('sc.gov.people', { names: p.governance.approvers.map((a) => a.name).join('، ') }) : t('sc.gov.nobody')}{' '}
              {p.governance.allowSelfApproval ? '' : t('sc.stage2.noSelf')}
            </p>
          </li>
          <li data-state={p.status === 'applied' ? 'done' : 'next'}>
            <strong>{t('sc.stage3.title')}</strong>
            <p className="small">{t('sc.stage3.body')}</p>
          </li>
        </ol>
      </section>

      <section className="section" aria-label={t('sc.summary.title')}>
        <p>
          <Badge tone={{ draft: 'info', submitted: 'warning', applied: 'success', discarded: undefined }[p.status]}>{t(`sc.status.${p.status}`)}</Badge>{' '}
          {t('sc.summary.main', { name: loc(p.mainDepartment?.nameEn, p.mainDepartment?.nameAr) })}
          {p.subDepartments.length ? ` · ${t('sc.summary.subs', { names: p.subDepartments.map((d) => loc(d.nameEn, d.nameAr)).join('، ') })}` : ''}
        </p>
        <p className="small">{p.description}</p>
        {p.notes.length ? <p className="small">{t('sc.dropped', { n: fmtNumber(p.notes.length) })}</p> : null}
        {p.changeSet ? (
          <div className="banner" data-tone={p.status === 'applied' ? 'success' : 'info'} role="status">
            <p>
              {p.status === 'applied' ? t('sc.applied.body', { n: fmtNumber(p.changeSet.number) }) : t('sc.submitted.body', { n: fmtNumber(p.changeSet.number) })}{' '}
              <Link href={`/governance/change-sets/${p.changeSet.id}`}>{t('sc.changeSet.open')}</Link>
              {p.diagram ? (
                <>
                  {' · '}
                  <Link href={`/diagrams/${p.diagram.id}`}>{t('sc.diagram.open', { name: p.diagram.name })}</Link>
                </>
              ) : null}
              {p.decisions.map((d) => (
                <span key={d.id}>
                  {' · '}
                  <Link href={`/decisions/${d.id}`}>{t('sc.decision.open', { n: fmtNumber(d.number) })}</Link>
                </span>
              ))}
            </p>
          </div>
        ) : null}
        {draftMode && canEdit ? (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button disabled={!!busy} onClick={() => run('accept', () => api(`${base}/accept-valid`, { method: 'POST', body: {} }))}>
              <Icon name="check" /> {t('sc.acceptValid')}
            </Button>
            <Button disabled={!!busy} onClick={() => run('ai', () => api(`${base}/ai-review`, { method: 'POST', body: {} }))}>
              <Icon name="eye" /> {t('sc.aiReview')}
            </Button>
            <Button variant="primary" disabled={!!busy || pending > 0 || !pr.accepted} onClick={() => run('submit', () => api(`${base}/submit`, { method: 'POST', body: {} }))}>
              <Icon name="flow" /> {t('sc.submit')}
            </Button>
            <Button disabled={!!busy} onClick={() => setRemoving(true)}>
              <Icon name="trash" /> {t('sc.discard')}
            </Button>
            {busy === 'ai' ? (
              <span role="status" aria-live="polite" className="small">
                {t('sc.phase.review')}
              </span>
            ) : null}
          </div>
        ) : null}
        {draftMode && pending > 0 ? <p className="small">{t('sc.submit.hint', { n: fmtNumber(pending) })}</p> : null}
      </section>

      {KINDS.map((kind) => {
        const group = p.items.filter((i) => i.kind === kind);
        if (!group.length) return null;
        return (
          <section key={kind} className="section" aria-labelledby={`sc-k-${kind}`}>
            <h2 id={`sc-k-${kind}`}>
              {t(`sc.kind.${kind}`)} ({fmtNumber(group.length)})
            </h2>
            <ul style={{ listStyle: 'none', padding: 0, display: 'grid', gap: 10 }}>
              {group.map((it) => (
                <li key={it.id} id={`sc-i-${it.id}`} className="bunyan-surface" style={{ padding: 12 }} aria-label={`${t(`sc.kind.${kind}`)} ${it.id}`}>
                  <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between', flexWrap: 'wrap' }}>
                    <div style={{ flex: '1 1 320px' }}>
                      {summary(it)}
                      {it.reason ? (
                        <p className="small">
                          <strong>{t('sc.reason')}</strong> {it.reason}
                        </p>
                      ) : null}
                      {it.kind === 'relationship' && it.issues.includes('relationship_not_allowed') && canEdit ? <p className="small">{t('sc.rel.fixHint')}</p> : null}
                      {it.issues.length ? (
                        <ul className="small" role="alert">
                          {it.issues.map((c) => (
                            <li key={c}>
                              <Badge tone="danger">{t('sc.issue')}</Badge> {issueText(c)}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                      {it.note === 'reused_same_name' ? <p className="small">{t('sc.note.reused')}</p> : null}
                      {it.note === 'dependency_rejected' ? <p className="small">{t('sc.note.dependency')}</p> : null}
                      {it.aiReview ? (
                        <p className="small">
                          <Badge tone={it.aiReview.verdict === 'ok' ? 'success' : 'warning'}>{t(`sc.ai.${it.aiReview.verdict}`)}</Badge> {it.aiReview.note}
                        </p>
                      ) : null}
                    </div>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                      <Badge tone={STATUS_TONE[it.status]}>{it.autoRejected ? t('sc.item.auto') : t(`sc.item.${it.status}`)}</Badge>
                      {draftMode && canEdit ? (
                        <>
                          <Button size="sm" disabled={!!busy || !it.valid || it.status === 'accepted'} onClick={() => decide(it, 'accepted')} aria-label={`${t('sc.act.accept')} ${it.id}`}>
                            {t('sc.act.accept')}
                          </Button>
                          <Button size="sm" disabled={!!busy || it.status === 'rejected'} onClick={() => decide(it, 'rejected')} aria-label={`${t('sc.act.reject')} ${it.id}`}>
                            {t('sc.act.reject')}
                          </Button>
                          {it.status !== 'pending' ? (
                            <Button size="sm" disabled={!!busy} onClick={() => decide(it, 'pending')} aria-label={`${t('sc.act.reopen')} ${it.id}`}>
                              {t('sc.act.reopen')}
                            </Button>
                          ) : null}
                          {EDIT_FIELDS[it.kind] && !it.data.existingId ? (
                            <Button size="sm" disabled={!!busy} onClick={() => startEdit(it)} aria-label={`${t('sc.act.edit')} ${it.id}`}>
                              <Icon name="edit" /> {t('sc.act.edit')}
                            </Button>
                          ) : null}
                        </>
                      ) : null}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      {editing ? (
        <Dialog
          title={t('sc.edit.title', { kind: t(`sc.kind.${editing.kind}`) })}
          onClose={() => setEditing(null)}
          actions={
            <>
              <Button onClick={() => setEditing(null)}>{t('common.cancel')}</Button>
              <Button variant="primary" onClick={saveEdit}>
                {t('common.save')}
              </Button>
            </>
          }
        >
          <p className="lede">{t('sc.edit.hint')}</p>
          {(EDIT_FIELDS[editing.kind] ?? []).map((k) => (
            <Field key={k} label={t(`sc.field.${k}`)}>
              {(fid) => fieldInput(k, fid)}
            </Field>
          ))}
        </Dialog>
      ) : null}
      {removing ? (
        <DeleteProposalDialog
          proposal={{ id: p.id, number: p.number, title: p.title, status: p.status, changeSetNumber: p.changeSet?.number }}
          onClose={() => setRemoving(false)}
          onDone={() => router.push('/smart-create')}
        />
      ) : null}
    </>
  );
}
