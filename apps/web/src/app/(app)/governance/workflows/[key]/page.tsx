// @ts-nocheck
'use client';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { ROLES, WORKFLOW_ACTIONS, validateWorkflow } from '@bunyan/metamodel';
import { Badge, Button, Dialog, ErrorBox, Field, Loading, PageHead, useErrorToast, useToast } from '@/components/ui';
import { api, ApiError, useFetch } from '@/lib/api';
import { useMe } from '@/lib/me';
import { useI18n } from '@/i18n';

const ACTION_COLOR = { submit: '#3b6fd6', assess: '#3b6fd6', approve: '#1f8f6c', apply: '#1f8f6c', reject: '#d1495b', return: '#e07a1f', withdraw: '#7b8798' };
const ENGINE_FIXED = ['draft', 'applied']; // states the engine relies on: they keep their keys

/** The editor of one workflow: its draft (states, transitions, roles), what is wrong in it, a diagram, and its versions. */
export default function WorkflowEditorPage() {
  const { key } = useParams();
  const { t, loc, fmtNumber, fmtDate } = useI18n();
  const { can } = useMe();
  const { toast } = useToast();
  const router = useRouter();
  const onError = useErrorToast();
  const detail = useFetch(`/governance/workflows/${key}`);
  const [def, setDef] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState('');
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [pick, setPick] = useState(null);
  const manage = can('workflow.manage');
  const d = detail.data;
  const editable = manage && !!d?.draft;
  const shown = def ?? d?.draft?.definition ?? d?.published?.definition ?? null;

  // the editing copy follows the draft that was loaded or saved
  useEffect(() => {
    if (d?.draft) {
      setDef(JSON.parse(JSON.stringify(d.draft.definition)));
      setDirty(false);
    } else setDef(null);
  }, [d]);

  const findings = useMemo(() => (shown ? validateWorkflow(shown) : []), [shown]);
  const errors = findings.filter((f) => f.level === 'error');
  const warnings = findings.filter((f) => f.level === 'warning');

  const edit = (fn) => {
    const next = JSON.parse(JSON.stringify(def));
    fn(next);
    setDef(next);
    setDirty(true);
  };
  const stateName = (k) => {
    const s = shown?.states.find((x) => x.key === k);
    return s ? loc(s.en, s.ar) : k;
  };

  async function run(name, fn) {
    setBusy(name);
    try {
      await fn();
    } catch (e) {
      onError(e);
    } finally {
      setBusy('');
    }
  }
  const save = () =>
    run('save', async () => {
      await api(`/governance/workflows/${key}/draft`, { method: 'PUT', body: { definition: def } });
      toast(t('wfe.savedDraft'));
      detail.reload();
    });
  const publish = () =>
    run('publish', async () => {
      if (dirty) await api(`/governance/workflows/${key}/draft`, { method: 'PUT', body: { definition: def } });
      await api(`/governance/workflows/${key}/publish`, { method: 'POST', body: {} });
      toast(t('wfe.published'));
      detail.reload();
    });
  const discard = () =>
    run('discard', async () => {
      await api(`/governance/workflows/${key}/draft`, { method: 'DELETE' });
      toast(t('wfe.discarded'));
      setConfirmDiscard(false);
      const rest = await api(`/governance/workflows/${key}`).catch(() => null);
      if (rest) detail.reload();
      else router.push('/governance/workflows');
    });
  const newVersion = () =>
    run('version', async () => {
      await api(`/governance/workflows/${key}/versions`, { method: 'POST', body: {} });
      detail.reload();
    });

  const addState = () =>
    edit((x) => {
      let n = x.states.length + 1;
      while (x.states.some((s) => s.key === `state_${n}`)) n++;
      x.states.push({ key: `state_${n}`, en: `State ${n}`, ar: `حالة ${n}` });
    });
  const removeState = (k) =>
    edit((x) => {
      x.states = x.states.filter((s) => s.key !== k);
      for (const tr of x.transitions) tr.from = tr.from.filter((f) => f !== k);
      x.transitions = x.transitions.filter((tr) => tr.to !== k && tr.from.length);
    });
  const renameState = (old, next) =>
    edit((x) => {
      const clean = next.toLowerCase().replace(/[^a-z0-9_]/g, '_');
      x.states.find((s) => s.key === old).key = clean;
      for (const tr of x.transitions) {
        tr.from = tr.from.map((f) => (f === old ? clean : f));
        if (tr.to === old) tr.to = clean;
      }
    });
  const addTransition = () =>
    edit((x) => {
      let n = x.transitions.length + 1;
      while (x.transitions.some((tr) => tr.key === `step_${n}`)) n++;
      x.transitions.push({ key: `step_${n}`, from: [x.states[0]?.key ?? 'draft'], to: x.states[1]?.key ?? 'draft', action: 'approve', en: `Step ${n}`, ar: `خطوة ${n}`, roles: ['architect'], distinct: true });
    });
  const toggleIn = (list, v) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const issueText = (f) => {
    const base = t(`wfv.${f.code}`);
    return f.ref ? `${base} (${f.ref === 'workflow' ? t('wfe.workflowItself') : f.ref})` : base;
  };

  if (detail.error && !d) return <ErrorBox error={detail.error} onRetry={detail.reload} />;
  if (!d || !shown) return <Loading />;

  return (
    <>
      <PageHead
        help="g12"
        eyebrow={t('wf.title')}
        title={loc(shown.en, shown.ar)}
        lede={loc(shown.descriptionEn, shown.descriptionAr)}
        actions={
          <Link href="/governance/workflows" className="bunyan-btn">
            {t('wfe.back')}
          </Link>
        }
      />

      <div className="row wfe-bar" role="group" aria-label={t('wfe.actions')}>
        {d.published ? <Badge tone="info">{t('wfe.publishedV', { n: fmtNumber(d.published.version) })}</Badge> : <Badge tone="warning">{t('wfe.neverPublished')}</Badge>}
        {d.draft ? <Badge tone="accent">{t('wfe.draftBadge', { n: fmtNumber(d.draft.version) })}{dirty ? ` · ${t('wfe.unsaved')}` : ''}</Badge> : null}
        {d.isDefault ? <Badge tone="success">{t('wf.default')}</Badge> : null}
        {editable ? (
          <>
            <Button disabled={!!busy || !dirty} onClick={save}>
              {t('wfe.save')}
            </Button>
            <Button variant="primary" disabled={!!busy || errors.length > 0} onClick={publish} aria-describedby="wfe-publish-hint">
              {t('wfe.publish')}
            </Button>
            <Button disabled={!!busy} onClick={() => setConfirmDiscard(true)}>
              {t('wfe.discard')}
            </Button>
          </>
        ) : manage && d.published ? (
          <Button variant="primary" disabled={!!busy} onClick={newVersion}>
            {t('wfe.newVersion')}
          </Button>
        ) : null}
      </div>
      {editable ? (
        <p className="small" id="wfe-publish-hint">
          {errors.length ? t('wfe.cannotPublish', { n: fmtNumber(errors.length) }) : t('wfe.canPublish')}
        </p>
      ) : (
        <p className="small">{manage ? t('wfe.readOnlyManage') : t('wfe.readOnly')}</p>
      )}

      <section className="section" aria-label={t('wfe.diagram')}>
        <h2>{t('wfe.diagram')}</h2>
        <FlowDiagram def={shown} pick={pick} setPick={setPick} />
        <ul className="rm-legend" aria-label={t('wfe.legend')}>
          {Object.entries(ACTION_COLOR).map(([a, c]) => (
            <li key={a} style={{ '--c': c }}>
              <span className="rm-swatch" aria-hidden="true" />
              {t(`wfe.action.${a}`)}
            </li>
          ))}
        </ul>
      </section>

      <section className="section" aria-label={t('wfe.checks')}>
        <h2>
          {t('wfe.checks')} <Badge tone={errors.length ? 'danger' : 'success'}>{errors.length ? t('wfe.errorsN', { n: fmtNumber(errors.length) }) : t('wfe.noErrors')}</Badge>{' '}
          {warnings.length ? <Badge tone="warning">{t('wfe.warningsN', { n: fmtNumber(warnings.length) })}</Badge> : null}
        </h2>
        {findings.length ? (
          <ul className="wfe-findings">
            {findings.map((f, i) => (
              <li key={`${f.code}-${f.ref}-${i}`} data-level={f.level}>
                <Badge tone={f.level === 'error' ? 'danger' : 'warning'}>{t(f.level === 'error' ? 'wfe.error' : 'wfe.warning')}</Badge> {issueText(f)}
              </li>
            ))}
          </ul>
        ) : (
          <p className="small">{t('wfe.allGood')}</p>
        )}
      </section>

      <section className="section" aria-label={t('wfe.general')}>
        <h2>{t('wfe.general')}</h2>
        <div className="wfe-grid">
          <Field label={t('wfe.key')}>{(id) => <input id={id} className="field" dir="ltr" value={shown.key} disabled />}</Field>
          <Field label={t('wfe.nameAr')}>{(id) => <input id={id} className="field" value={shown.ar} disabled={!editable} maxLength={100} onChange={(e) => edit((x) => (x.ar = e.target.value))} />}</Field>
          <Field label={t('wfe.nameEn')}>{(id) => <input id={id} className="field" dir="ltr" value={shown.en} disabled={!editable} maxLength={100} onChange={(e) => edit((x) => (x.en = e.target.value))} />}</Field>
          <Field label={t('wfe.descAr')}>{(id) => <input id={id} className="field" value={shown.descriptionAr} disabled={!editable} maxLength={400} onChange={(e) => edit((x) => (x.descriptionAr = e.target.value))} />}</Field>
          <Field label={t('wfe.descEn')}>{(id) => <input id={id} className="field" dir="ltr" value={shown.descriptionEn} disabled={!editable} maxLength={400} onChange={(e) => edit((x) => (x.descriptionEn = e.target.value))} />}</Field>
        </div>
      </section>

      <section className="section" aria-label={t('wfe.states')}>
        <div className="row-between">
          <h2>
            {t('wf.states')} ({fmtNumber(shown.states.length)})
          </h2>
          {editable ? (
            <Button size="sm" onClick={addState}>
              {t('wfe.addState')}
            </Button>
          ) : null}
        </div>
        <div className="bunyan-surface table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">{t('wfe.key')}</th>
                <th scope="col">{t('wfe.nameAr')}</th>
                <th scope="col">{t('wfe.nameEn')}</th>
                <th scope="col">{t('wfe.final')}</th>
                <th scope="col" />
              </tr>
            </thead>
            <tbody>
              {shown.states.map((s) => (
                <tr key={s.key}>
                  <td>
                    <input className="field" dir="ltr" aria-label={t('wfe.key')} value={s.key} disabled={!editable || ENGINE_FIXED.includes(s.key)} maxLength={40} onChange={(e) => renameState(s.key, e.target.value)} />
                    {s.key === shown.initial ? <Badge tone="info">{t('wfe.initial')}</Badge> : null}
                  </td>
                  <td>
                    <input className="field" aria-label={t('wfe.nameAr')} value={s.ar} disabled={!editable} maxLength={80} onChange={(e) => edit((x) => (x.states.find((z) => z.key === s.key).ar = e.target.value))} />
                  </td>
                  <td>
                    <input className="field" dir="ltr" aria-label={t('wfe.nameEn')} value={s.en} disabled={!editable} maxLength={80} onChange={(e) => edit((x) => (x.states.find((z) => z.key === s.key).en = e.target.value))} />
                  </td>
                  <td>
                    <input type="checkbox" aria-label={t('wfe.final')} checked={!!s.final} disabled={!editable || s.key === 'draft'} onChange={(e) => edit((x) => (x.states.find((z) => z.key === s.key).final = e.target.checked || undefined))} />
                  </td>
                  <td>
                    {editable && !ENGINE_FIXED.includes(s.key) ? (
                      <Button size="sm" onClick={() => removeState(s.key)} aria-label={`${t('wfe.remove')} ${s.key}`}>
                        {t('wfe.remove')}
                      </Button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small">{t('wfe.statesNote')}</p>
      </section>

      <section className="section" aria-label={t('wf.transitions')}>
        <div className="row-between">
          <h2>
            {t('wf.transitions')} ({fmtNumber(shown.transitions.length)})
          </h2>
          {editable ? (
            <Button size="sm" onClick={addTransition}>
              {t('wfe.addTransition')}
            </Button>
          ) : null}
        </div>
        <div className="stack">
          {shown.transitions.map((tr, i) => (
            <div key={tr.key + i} className="bunyan-surface wfe-tr" data-pad="true" data-on={pick?.key === tr.key ? 'true' : undefined}>
              <div className="wfe-grid">
                <Field label={t('wfe.key')}>{(id) => <input id={id} className="field" dir="ltr" value={tr.key} disabled={!editable} maxLength={40} onChange={(e) => edit((x) => (x.transitions[i].key = e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_')))} />}</Field>
                <Field label={t('wfe.nameAr')}>{(id) => <input id={id} className="field" value={tr.ar} disabled={!editable} maxLength={80} onChange={(e) => edit((x) => (x.transitions[i].ar = e.target.value))} />}</Field>
                <Field label={t('wfe.nameEn')}>{(id) => <input id={id} className="field" dir="ltr" value={tr.en} disabled={!editable} maxLength={80} onChange={(e) => edit((x) => (x.transitions[i].en = e.target.value))} />}</Field>
                <Field label={t('wfe.action')}>
                  {(id) => (
                    <select id={id} className="field" value={tr.action} disabled={!editable} onChange={(e) => edit((x) => (x.transitions[i].action = e.target.value))}>
                      {WORKFLOW_ACTIONS.map((a) => (
                        <option key={a} value={a}>
                          {t(`wfe.action.${a}`)}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
                <Field label={t('wfe.toState')}>
                  {(id) => (
                    <select id={id} className="field" value={tr.to} disabled={!editable} onChange={(e) => edit((x) => (x.transitions[i].to = e.target.value))}>
                      {shown.states.map((s) => (
                        <option key={s.key} value={s.key}>
                          {loc(s.en, s.ar)}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
              </div>
              <fieldset className="wfe-chips">
                <legend>{t('wfe.fromStates')}</legend>
                {shown.states.map((s) => (
                  <label key={s.key} className="check-row">
                    <input type="checkbox" checked={tr.from.includes(s.key)} disabled={!editable} onChange={() => edit((x) => (x.transitions[i].from = toggleIn(x.transitions[i].from, s.key)))} /> {loc(s.en, s.ar)}
                  </label>
                ))}
              </fieldset>
              <fieldset className="wfe-chips">
                <legend>{t('wf.roles')}</legend>
                {ROLES.map((r) => (
                  <label key={r} className="check-row">
                    <input type="checkbox" checked={tr.roles.includes(r)} disabled={!editable} onChange={() => edit((x) => (x.transitions[i].roles = toggleIn(x.transitions[i].roles, r)))} /> {t(`role.${r}`)}
                  </label>
                ))}
              </fieldset>
              <fieldset className="wfe-chips">
                <legend>{t('wf.rules')}</legend>
                {[
                  ['authorOnly', 'wf.authorOnly'],
                  ['distinct', 'wf.distinct'],
                  ['needsComment', 'wf.needsComment'],
                  ['autoApply', 'wf.autoApply'],
                ].map(([f, label]) => (
                  <label key={f} className="check-row">
                    <input type="checkbox" checked={!!tr[f]} disabled={!editable} onChange={(e) => edit((x) => (x.transitions[i][f] = e.target.checked || undefined))} /> {t(label)}
                  </label>
                ))}
              </fieldset>
              {editable ? (
                <Button size="sm" onClick={() => edit((x) => x.transitions.splice(i, 1))}>
                  {t('wfe.remove')}
                </Button>
              ) : null}
            </div>
          ))}
        </div>
      </section>

      <section className="section" aria-label={t('wfe.history')}>
        <h2>{t('wfe.history')}</h2>
        <div className="bunyan-surface table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">{t('wfe.versionCol')}</th>
                <th scope="col">{t('wfe.statusCol')}</th>
                <th scope="col">{t('wfe.updated')}</th>
              </tr>
            </thead>
            <tbody>
              {d.versions.map((v) => (
                <tr key={v.version}>
                  <td>{fmtNumber(v.version)}</td>
                  <td>
                    <Badge tone={v.status === 'published' ? 'success' : v.status === 'draft' ? 'accent' : undefined}>{t(`wfe.status.${v.status}`)}</Badge>
                  </td>
                  <td>{fmtDate(v.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small">{t('wfe.historyNote')}</p>
      </section>

      {confirmDiscard ? (
        <Dialog
          title={t('wfe.discard')}
          onClose={() => setConfirmDiscard(false)}
          actions={
            <Button variant="danger" disabled={!!busy} onClick={discard}>
              {t('wfe.discard')}
            </Button>
          }
        >
          <p>{t('wfe.discardBody')}</p>
        </Dialog>
      ) : null}
    </>
  );
}

/** The states as boxes in columns by how far they are from the start, the transitions as coloured arrows. */
function FlowDiagram({ def, pick, setPick }) {
  const { t, loc, locale } = useI18n();
  const rtl = locale === 'ar';
  const NODE_W = 150;
  const NODE_H = 44;
  const COL = 210;
  const ROW = 78;
  const layout = useMemo(() => {
    const depth = new Map([[def.initial, 0]]);
    const queue = [def.initial];
    while (queue.length) {
      const cur = queue.shift();
      for (const tr of def.transitions) if (tr.from.includes(cur) && !depth.has(tr.to)) (depth.set(tr.to, depth.get(cur) + 1), queue.push(tr.to));
    }
    const orphan = Math.max(0, ...depth.values()) + 1;
    for (const s of def.states) if (!depth.has(s.key)) depth.set(s.key, orphan);
    const cols = new Map();
    for (const s of def.states) (cols.get(depth.get(s.key)) ?? cols.set(depth.get(s.key), []).get(depth.get(s.key))).push(s.key);
    const maxCol = Math.max(...cols.keys());
    const maxRows = Math.max(...[...cols.values()].map((c) => c.length));
    const W = (maxCol + 1) * COL + 40;
    const H = maxRows * ROW + 70;
    const pos = new Map();
    for (const [c, keys] of cols) keys.forEach((k, i) => pos.set(k, { x: (rtl ? maxCol - c : c) * COL + COL / 2 + 10, y: 40 + i * ROW + (H - 70 - keys.length * ROW) / 2 + NODE_H / 2 }));
    return { pos, W, H };
  }, [def, rtl]);
  const arrows = def.transitions.flatMap((tr) => tr.from.filter((f) => layout.pos.has(f) && layout.pos.has(tr.to)).map((f, j) => ({ tr, from: f, to: tr.to, j })));
  const lit = (a) => !pick || pick.key === a.tr.key;
  return (
    <div className="bunyan-surface rm-graph-wrap">
      <svg className="rm-graph" style={{ width: '100%', minWidth: Math.min(layout.W, 760) }} viewBox={`0 0 ${layout.W} ${layout.H}`} role="group" aria-label={t('wfe.diagram')}>
        <defs>
          {Object.entries(ACTION_COLOR).map(([a, c]) => (
            <marker key={a} id={`wfe-arrow-${a}`} viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="12" markerHeight="12" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill={c} />
            </marker>
          ))}
        </defs>
        {arrows.map((a, i) => {
          const p = layout.pos.get(a.from);
          const q = layout.pos.get(a.to);
          const same = a.from === a.to;
          const forward = rtl ? q.x < p.x : q.x > p.x;
          const x1 = p.x + (forward ? (rtl ? -1 : 1) * NODE_W / 2 : 0);
          const y1 = p.y + (forward ? 0 : q.y >= p.y ? NODE_H / 2 : -NODE_H / 2);
          const x2 = q.x + (forward ? (rtl ? 1 : -1) * NODE_W / 2 : 0);
          const y2 = q.y + (forward ? 0 : q.y >= p.y ? -NODE_H / 2 : NODE_H / 2);
          const lift = forward ? 0 : 38 + (i % 3) * 12;
          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2;
          const d = same
            ? `M ${p.x - 20} ${p.y - NODE_H / 2} C ${p.x - 20} ${p.y - NODE_H / 2 - 40}, ${p.x + 20} ${p.y - NODE_H / 2 - 40}, ${p.x + 20} ${p.y - NODE_H / 2}`
            : forward
              ? `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`
              : `M ${x1} ${y1} C ${x1} ${y1 + (q.y >= p.y ? lift : -lift)}, ${x2} ${y2 - (q.y >= p.y ? lift : -lift)}, ${x2} ${y2}`;
          const color = ACTION_COLOR[a.tr.action] ?? '#667';
          return (
            <g key={`${a.tr.key}-${a.from}-${i}`} className="wfe-arrow" data-dim={lit(a) ? undefined : 'true'}>
              <path d={d} fill="none" stroke={color} strokeWidth={lit(a) && pick ? 3 : 1.8} markerEnd={`url(#wfe-arrow-${a.tr.action})`} opacity="0.85" />
              <path d={d} fill="none" stroke="transparent" strokeWidth="14" style={{ cursor: 'pointer' }} tabIndex={0} role="button" aria-label={loc(a.tr.en, a.tr.ar)} onClick={() => setPick(pick?.key === a.tr.key ? null : { key: a.tr.key })} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setPick(pick?.key === a.tr.key ? null : { key: a.tr.key }))} />
            </g>
          );
        })}
        {def.states.map((s) => {
          const p = layout.pos.get(s.key);
          return (
            <g key={s.key} transform={`translate(${p.x - NODE_W / 2}, ${p.y - NODE_H / 2})`} className="wfe-node" data-final={s.final ? 'true' : undefined} data-initial={s.key === def.initial ? 'true' : undefined}>
              <title>{s.key}</title>
              <rect width={NODE_W} height={NODE_H} rx="12" />
              <text x={NODE_W / 2} y="27" textAnchor="middle">
                {(() => {
                  const n = loc(s.en, s.ar);
                  return n.length > 18 ? `${n.slice(0, 17)}…` : n;
                })()}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
