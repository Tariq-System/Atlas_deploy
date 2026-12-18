// @ts-nocheck
'use client';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { TypeBadge } from '@/components/common';
import { Collapsible } from '@/components/Collapsible';
import { DecisionChecks } from '@/components/DecisionChecks';
import { WeightedComparison } from '@/components/WeightedComparison';
import { DecisionAiPanel } from '@/components/DecisionAiPanel';
import { SectionHelp } from '@/components/SectionHelp';
import { Badge, Button, Dialog, Empty, ErrorBox, Field, Icon, Loading, PageHead, useErrorToast, useToast } from '@/components/ui';
import { api, useFetch } from '@/lib/api';
import { displayName } from '@/lib/people';
import { useI18n } from '@/i18n';
import { STATUS_TONE } from '@/lib/decisions';

const PHASES = ['preliminary', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'requirements'];
const CHARS = ['maintainability', 'testability', 'deployability', 'scalability', 'availability', 'security', 'extensibility', 'performance', 'interoperability', 'cost'];
const NOTE_REQUIRED = ['return', 'reject', 'implement', 'verify'];
const ACTIONS = ['submit', 'approve', 'return', 'reject', 'implement', 'verify'];
const EMPTY_OPTION = { name: '', description: '', consequences: '', scores: [] };

/** A decision as the form edits it. */
function toForm(d) {
  return {
    title: d.title,
    structural: d.structural,
    admPhase: d.admPhase ?? '',
    revisitDate: d.revisitDate ?? '',
    characteristics: d.characteristics ?? [],
    context: d.context,
    decision: d.decision,
    rationale: d.rationale,
    tradeoffs: d.tradeoffs,
    consequences: d.consequences,
    options: (d.options ?? []).map((o) => ({ ...EMPTY_OPTION, ...o })),
    criteria: d.criteria ?? [],
    elements: d.elements ?? [],
  };
}

export default function DecisionPage() {
  const { id } = useParams();
  const { t, loc, locale, fmtNumber, fmtDate } = useI18n();
  const { toast } = useToast();
  const onError = useErrorToast();
  const res = useFetch(`/decisions/${id}`);
  const impact = useFetch(`/decisions/${id}/impact`);
  const router = useRouter();
  const [discarding, setDiscarding] = useState(false);
  const [edit, setEdit] = useState(false);
  const [form, setForm] = useState(null);
  const [act, setAct] = useState(null); // the review step being confirmed
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [pick, setPick] = useState('');
  const [found, setFound] = useState([]);
  const [replacing, setReplacing] = useState(false);
  const [candidates, setCandidates] = useState([]);
  const [by, setBy] = useState('');

  useEffect(() => {
    if (!edit || pick.trim().length < 2) {
      setFound([]);
      return;
    }
    const h = setTimeout(() => api(`/repository/objects?q=${encodeURIComponent(pick)}&limit=8`).then((r) => setFound(r.rows ?? r.items ?? [])).catch(() => setFound([])), 250);
    return () => clearTimeout(h);
  }, [pick, edit]);

  if (res.loading && !res.data) return <Loading />;
  if (res.error) return <ErrorBox error={res.error} />;
  const d = res.data;
  const can = d.can;
  const crit = edit ? form.criteria : d.criteria;
  const opts = edit ? form.options : d.options;

  const startEdit = () => {
    setForm(toForm(d));
    setEdit(true);
  };
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const setOption = (i, patch) => set({ options: form.options.map((o, j) => (j === i ? { ...o, ...patch } : o)) });
  const setScore = (i, k, v) => {
    const scores = Array.from({ length: form.criteria.length }, (_, c) => form.options[i].scores?.[c] ?? 3);
    scores[k] = Number(v);
    setOption(i, { scores });
  };
  const addCriterion = () => set({ criteria: [...form.criteria, { name: '', weight: 0 }], options: form.options.map((o) => ({ ...o, scores: [...(o.scores ?? []), 3] })) });
  const removeCriterion = (k) => set({ criteria: form.criteria.filter((_, j) => j !== k), options: form.options.map((o) => ({ ...o, scores: (o.scores ?? []).filter((_, j) => j !== k) })) });
  const evenWeights = () => set({ criteria: form.criteria.map((c) => ({ ...c, weight: Math.round((1000 / form.criteria.length)) / 1000 })) });
  const weightSum = form ? form.criteria.reduce((a, c) => a + Number(c.weight || 0), 0) : 0;

  const save = async () => {
    setBusy(true);
    try {
      const body = {
        title: form.title,
        structural: form.structural,
        admPhase: form.admPhase || null,
        revisitDate: form.revisitDate || null,
        characteristics: form.characteristics,
        context: form.context,
        decision: form.decision,
        rationale: form.rationale,
        tradeoffs: form.tradeoffs,
        consequences: form.consequences,
        options: form.options.map((o) => ({ ...o, scores: form.criteria.length ? Array.from({ length: form.criteria.length }, (_, c) => o.scores?.[c] ?? 3) : undefined })),
        criteria: form.criteria.map((c) => ({ name: c.name, weight: Number(c.weight) })),
        elementIds: form.elements.map((e) => e.id),
      };
      await api(`/decisions/${id}`, { method: 'PUT', body });
      toast(t('dec.saved'), 'success');
      setEdit(false);
      res.reload();
    } catch (e) {
      onError(e);
    } finally {
      setBusy(false);
    }
  };

  const run = async (action, text) => {
    setBusy(true);
    try {
      const r = await api(`/decisions/${id}/${action}`, { method: 'POST', body: { note: text } });
      toast(r.pending ? t('dec.pending') : t(`dec.done.${action}`), 'success');
      if (r.warnings?.length) toast(t('dec.warnings', { n: fmtNumber(r.warnings.length) }), 'warning');
      setAct(null);
      setNote('');
      res.reload();
    } catch (e) {
      if (e?.code === 'decision_incomplete') toast(t('err.decision_incomplete'), 'danger');
      else onError(e);
      setAct(null);
      res.reload();
    } finally {
      setBusy(false);
    }
  };
  const press = (action) => (NOTE_REQUIRED.includes(action) || action === 'approve' ? setAct(action) : run(action, ''));

  const discard = async () => {
    setBusy(true);
    try {
      await api(`/decisions/${id}`, { method: 'DELETE' });
      toast(t('dec.discarded'), 'success');
      router.push('/decisions');
    } catch (e) {
      onError(e);
      setDiscarding(false);
      res.reload();
    } finally {
      setBusy(false);
    }
  };

  const openReplace = async () => {
    setReplacing(true);
    try {
      const r = await api('/decisions?limit=100');
      setCandidates(r.rows.filter((x) => x.id !== id && ['approved', 'implemented', 'verified'].includes(x.status)));
    } catch (e) {
      onError(e);
    }
  };
  const replace = async () => {
    setBusy(true);
    try {
      await api(`/decisions/${id}/supersede`, { method: 'POST', body: { by } });
      toast(t('dec.done.supersede'), 'success');
      setReplacing(false);
      res.reload();
    } catch (e) {
      onError(e);
    } finally {
      setBusy(false);
    }
  };

  // the state of each section, from the completeness check, for the guide under its title
  const bad = new Set(d.checks.map((c) => c.code));
  const st = {
    options: bad.has('decision_options_missing') ? 'missing' : 'ok',
    compare: ['decision_weights_invalid', 'decision_scores_incomplete', 'decision_structural_needs_analysis'].some((c) => bad.has(c)) ? 'missing' : d.criteria.length || d.structural ? 'ok' : 'optional',
    elements: bad.has('decision_elements_missing') ? 'missing' : 'ok',
    impact: d.elements.length ? 'ok' : 'optional',
  };
  const stat = (eid) => impact.data?.elements.find((x) => x.id === eid);

  /** A suggestion of the language model goes into the form, to be read and saved by the author; text is added to what is there. */
  const applyAi = (sg) => {
    const base = edit ? form : toForm(d);
    const join = (cur, add) => (String(cur ?? '').trim() ? `${String(cur).trim()}\n${add}` : add);
    let patch = {};
    if (sg.kind === 'field') patch = { [sg.field]: sg.field === 'title' ? sg.text : join(base[sg.field], sg.text) };
    if (sg.kind === 'characteristics') patch = { characteristics: [...new Set([...base.characteristics, ...sg.values])] };
    if (sg.kind === 'phase') patch = { admPhase: sg.value };
    if (sg.kind === 'options') {
      const kept = base.options.filter((o) => (o.name ?? '').trim() || (o.description ?? '').trim());
      patch = { options: [...kept, ...sg.items.map((o) => ({ ...EMPTY_OPTION, ...o, scores: base.criteria.map(() => 3) }))].slice(0, 8) };
    }
    if (sg.kind === 'elements') patch = { elements: [...base.elements, ...sg.items.filter((e) => !base.elements.some((x) => x.id === e.id))] };
    if (edit) set(patch);
    else {
      setForm({ ...base, ...patch });
      setEdit(true);
    }
    toast(t('dec.ai.applied'), 'success');
  };

  const blocks = d.checks.filter((c) => c.severity === 'block');
  const warns = d.checks.filter((c) => c.severity === 'warn');
  const s = d.sensitivity;
  const matrix = !edit && d.criteria.length > 0 && d.options.length > 0;

  return (
    <>
      <PageHead
        eyebrow={`${d.code} · ${t('nav.decisions')}`}
        title={edit ? form.title || d.title : d.title}
        lede={`${t(`dec.status.${d.status}`)} · ${displayName(d.createdByName, locale)}`}
        actions={
          <>
            <Link className="bunyan-btn" href="/decisions">{t('dec.back')}</Link>
            <a className="bunyan-btn" href={`/api/proxy/decisions/${id}/export`}>
              <Icon name="download" /> {t('dec.export')}
            </a>
            {can.edit && !edit ? <Button onClick={startEdit}><Icon name="edit" /> {t('common.edit')}</Button> : null}
            {edit ? <Button onClick={() => setEdit(false)}>{t('common.cancel')}</Button> : null}
            {edit ? <Button variant="primary" disabled={busy} onClick={save}><Icon name="save" /> {t('common.save')}</Button> : null}
          </>
        }
      />

      {edit ? (
        <div className="dec-editbar" role="group" aria-label={t('dec.actions')}>
          <div>
            <strong>{t('dec.editing', { code: d.code })}</strong>
            <span className="small">{t('dec.editing.hint')}</span>
          </div>
          <div className="dec-editbar-actions">
            <Button onClick={() => setEdit(false)}>{t('common.cancel')}</Button>
            <Button variant="primary" disabled={busy} onClick={save}><Icon name="save" /> {t('common.save')}</Button>
          </div>
        </div>
      ) : null}

      <div className="dec-bar" role="group" aria-label={t('dec.actions')}>
        <Badge tone={STATUS_TONE[d.status]}>{t(`dec.status.${d.status}`)}</Badge>
        {d.structural ? <Badge>{t('dec.structural')}</Badge> : null}
        {d.revisitDue ? <Badge tone="warning">{t('dec.due')}</Badge> : null}
        {!edit &&
          ACTIONS.filter((a) => can[a]).map((a) => (
            <Button key={a} variant={a === 'approve' || a === 'submit' ? 'primary' : undefined} disabled={busy || (a === 'submit' && blocks.length > 0)} onClick={() => press(a)}>
              {t(`dec.act.${a}`)}
            </Button>
          ))}
        {!edit && can.supersede ? <Button onClick={openReplace}>{t('dec.act.supersede')}</Button> : null}
        {!edit && can.discard ? <Button onClick={() => setDiscarding(true)}><Icon name="trash" /> {t('dec.act.discard')}</Button> : null}
      </div>

      {!edit ? (
        <div className="dec-next" data-status={d.status} role="note">
          <strong>{t(`dec.next.${d.status}.title`)}</strong>
          <p>{t(`dec.next.${d.status}`, { n: fmtNumber(d.required) })}</p>
        </div>
      ) : null}

      {d.replacedBy ? (
        <p className="notice" role="note">
          {t('dec.supersededBy')} <Link href={`/decisions/${d.replacedBy.id}`}>{d.replacedBy.code}: {d.replacedBy.title}</Link>
        </p>
      ) : null}
      {d.supersedes.length ? (
        <p className="notice" role="note">
          {t('dec.supersedes')}{' '}
          {d.supersedes.map((x) => (
            <Link key={x.id} href={`/decisions/${x.id}`}>{x.code}: {x.title} </Link>
          ))}
        </p>
      ) : null}

      {d.status === 'draft' || d.status === 'in_review' ? (
        <Collapsible id="h-checks" title={t('dec.s.checks')}>
          <DecisionChecks violations={d.checks} structural={d.structural} hasCriteria={d.criteria.length > 0} />
          {can.edit ? <DecisionAiPanel id={id} onApply={applyAi} /> : null}
        </Collapsible>
      ) : null}

      <Collapsible id="h-main" title={t('dec.s.decision')}>
        {edit ? (
          <div className="dec-form">
            <Field label={t('dec.f.title')}>{(id) => <input id={id} className="field" value={form.title} maxLength={200} onChange={(e) => set({ title: e.target.value })} />}</Field>
            <div className="dec-form-3">
              <Field label={t('dec.phase')}>{(id) => <select id={id} className="field" value={form.admPhase} onChange={(e) => set({ admPhase: e.target.value })}>
                  <option value="">-</option>
                  {PHASES.map((p) => <option key={p} value={p}>{t(`dec.phase.${p}`)}</option>)}
                </select>}</Field>
              <Field label={t('dec.revisit')} hint={t('dec.revisit.hint')}>{(id) => <input id={id} type="date" className="field" value={form.revisitDate} onChange={(e) => set({ revisitDate: e.target.value })} />}</Field>
              <label className="dec-toggle" data-on={form.structural ? 'true' : undefined}>
                <input type="checkbox" checked={form.structural} onChange={(e) => set({ structural: e.target.checked })} />
                <span><strong>{t('dec.f.structural')}</strong><small>{t('dec.f.structural.hint')}</small></span>
              </label>
            </div>
            <div className="dec-form-2">
              <Field label={t('dec.s.context')} hint={t('dec.context.hint')}>{(id) => <textarea id={id} className="field" rows={5} value={form.context} onChange={(e) => set({ context: e.target.value })} />}</Field>
              <Field label={t('dec.s.decision')} hint={t('dec.decision.hint')}>{(id) => <textarea id={id} className="field" rows={5} value={form.decision} onChange={(e) => set({ decision: e.target.value })} />}</Field>
            </div>
            <Field label={t('dec.s.rationale')}>{(id) => <textarea id={id} className="field" rows={5} value={form.rationale} onChange={(e) => set({ rationale: e.target.value })} />}</Field>
            <div className="dec-form-2">
              <Field label={t('dec.s.tradeoffs')} hint={t('dec.tradeoffs.hint')}>{(id) => <textarea id={id} className="field" rows={4} value={form.tradeoffs} onChange={(e) => set({ tradeoffs: e.target.value })} />}</Field>
              <Field label={t('dec.s.consequences')}>{(id) => <textarea id={id} className="field" rows={4} value={form.consequences} onChange={(e) => set({ consequences: e.target.value })} />}</Field>
            </div>
            <fieldset className="dec-chips">
              <legend>{t('dec.s.characteristics')}</legend>
              {CHARS.map((c) => (
                <label key={c} className="dec-chip" data-on={form.characteristics.includes(c) ? 'true' : undefined}>
                  <input type="checkbox" checked={form.characteristics.includes(c)} onChange={(e) => set({ characteristics: e.target.checked ? [...form.characteristics, c] : form.characteristics.filter((x) => x !== c) })} /> {t(`dec.char.${c}`)}
                </label>
              ))}
            </fieldset>
          </div>
        ) : (
          <dl className="dec-dl">
            <dt>{t('dec.s.context')}</dt><dd>{d.context || '-'}</dd>
            <dt>{t('dec.s.decision')}</dt><dd><strong>{d.decision || '-'}</strong></dd>
            <dt>{t('dec.s.rationale')}</dt><dd>{d.rationale || '-'}</dd>
            <dt>{t('dec.s.tradeoffs')}</dt><dd>{d.tradeoffs || '-'}</dd>
            <dt>{t('dec.s.consequences')}</dt><dd>{d.consequences || '-'}</dd>
            <dt>{t('dec.s.characteristics')}</dt><dd>{d.characteristics.length ? d.characteristics.map((c) => <Badge key={c}>{t(`dec.char.${c}`)}</Badge>) : '-'}</dd>
            <dt>{t('dec.phase')}</dt><dd>{d.admPhase ? t(`dec.phase.${d.admPhase}`) : '-'}</dd>
            <dt>{t('dec.revisit')}</dt><dd>{d.revisitDate ? fmtDate(d.revisitDate) : '-'}</dd>
          </dl>
        )}
      </Collapsible>

      {!edit ? (
        <Collapsible id="h-impact" title={t('dec.s.impact')}>
          <SectionHelp k="impact" state={st.impact} detail={fmtNumber(d.elements.length)} />
          <p className="lede">{t('dec.impact.lede')}</p>
          {impact.loading && !impact.data ? <Loading /> : impact.data && impact.data.elements.length ? (
            <>
              <div className="dec-impact-totals" role="group" aria-label={t('dec.s.impact')}>
                {['elements', 'relationships', 'dependents', 'diagrams', 'otherDecisions'].map((k) => (
                  <div key={k}>
                    <strong>{fmtNumber(impact.data.totals[k])}</strong>
                    <span>{t(`dec.impact.${k}`)}</span>
                  </div>
                ))}
              </div>
              <div className="bunyan-surface table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th scope="col">{t('dec.impact.element')}</th>
                      <th scope="col">{t('dec.impact.relationships')}</th>
                      <th scope="col">{t('dec.impact.dependents')}</th>
                      <th scope="col">{t('dec.impact.diagrams')}</th>
                      <th scope="col">{t('dec.impact.otherDecisions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {impact.data.elements.map((e) => (
                      <tr key={e.id}>
                        <td><Link href={`/repository/${e.id}`}>{loc(e.name, e.nameAr)}</Link> <TypeBadge type={e.typeKey} /></td>
                        <td>{fmtNumber(e.relationships)}</td>
                        <td>{fmtNumber(e.dependents)}</td>
                        <td>{fmtNumber(e.diagrams)}</td>
                        <td>{fmtNumber(e.otherDecisions)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="small">{t('dec.impact.rule')}</p>
            </>
          ) : <Empty>{t('dec.impact.none')}</Empty>}
        </Collapsible>
      ) : null}

      <Collapsible id="h-options" title={t('dec.s.options')}>
        <SectionHelp k="options" state={st.options} detail={fmtNumber(opts.length)} />
        {edit ? (
          <>
            {form.options.map((o, i) => (
              <div className="bunyan-surface dec-option" key={i}>
                <div className="dec-option-head">
                  <span className="dec-num" aria-hidden="true">{fmtNumber(i + 1)}</span>
                  <strong>{o.name || `${t('dec.opt.name')} ${fmtNumber(i + 1)}`}</strong>
                  {form.options.length > 2 ? <Button size="sm" onClick={() => set({ options: form.options.filter((_, j) => j !== i) })}><Icon name="trash" /> {t('dec.opt.remove')}</Button> : null}
                </div>
                <Field label={`${t('dec.opt.name')} ${fmtNumber(i + 1)}`}>{(id) => <input id={id} className="field" value={o.name} maxLength={120} onChange={(e) => setOption(i, { name: e.target.value })} />}</Field>
                <div className="dec-form-2">
                  <Field label={t('dec.opt.desc')}>{(id) => <textarea id={id} className="field" rows={3} value={o.description} onChange={(e) => setOption(i, { description: e.target.value })} />}</Field>
                  <Field label={t('dec.opt.consequences')}>{(id) => <textarea id={id} className="field" rows={3} value={o.consequences} onChange={(e) => setOption(i, { consequences: e.target.value })} />}</Field>
                </div>
              </div>
            ))}
            {form.options.length < 8 ? <Button onClick={() => set({ options: [...form.options, { ...EMPTY_OPTION }] })}><Icon name="plus" /> {t('dec.opt.add')}</Button> : null}
          </>
        ) : opts.length ? (
          <ol className="dec-opt-cards">
            {opts.map((o, i) => (
              <li key={i} data-best={s && s.winner === i ? 'true' : undefined}>
                <span className="dec-num" aria-hidden="true">{fmtNumber(i + 1)}</span>
                <div>
                  <h4>{o.name || `${t('dec.opt.name')} ${fmtNumber(i + 1)}`} {s && s.winner === i ? <Badge tone="success">{t('dec.winner')}</Badge> : null}</h4>
                  <p>{o.description}</p>
                  {o.consequences ? <p className="small"><strong>{t('dec.opt.consequences')}:</strong> {o.consequences}</p> : null}
                </div>
              </li>
            ))}
          </ol>
        ) : <Empty>{t('dec.opt.none')}</Empty>}
      </Collapsible>

      <Collapsible id="h-compare" title={t('dec.s.comparison')}>
        <SectionHelp k="compare" state={st.compare} detail={fmtNumber(crit.length)} />
        <p className="lede">{t('dec.compare.hint')}</p>
        <WeightedComparison editing={edit} criteria={crit} options={opts} onChange={(criteria, options) => set({ criteria, options })} />
      </Collapsible>

      <Collapsible id="h-elements" title={t('dec.s.elements')}>
        <SectionHelp k="elements" state={st.elements} detail={fmtNumber((edit ? form.elements : d.elements).length)} />
        {edit ? (
          <>
            <Field label={t('dec.elem.search')}>{(id) => <input id={id} className="field" type="search" value={pick} onChange={(e) => setPick(e.target.value)} placeholder={t('dec.elem.search')} />}</Field>
            {found.length ? (
              <ul className="dec-found" aria-label={t('dec.elem.search')}>
                {found.filter((o) => !form.elements.some((e) => e.id === o.id)).map((o) => (
                  <li key={o.id}>
                    <Button size="sm" onClick={() => { set({ elements: [...form.elements, o] }); setPick(''); }}><Icon name="plus" /> {loc(o.name, o.nameAr)}</Button>
                  </li>
                ))}
              </ul>
            ) : null}
            <ul className="dec-el-chips" aria-label={t('dec.s.elements')}>
              {form.elements.map((o) => (
                <li key={o.id}>
                  <span>{loc(o.name, o.nameAr)}</span> <TypeBadge type={o.typeKey} />
                  <button type="button" className="dec-el-x" aria-label={`${t('dec.opt.remove')} ${loc(o.name, o.nameAr)}`} onClick={() => set({ elements: form.elements.filter((e) => e.id !== o.id) })}><Icon name="close" /></button>
                </li>
              ))}
              {!form.elements.length ? <li className="small muted">{t('dec.elem.none')}</li> : null}
            </ul>
          </>
        ) : d.elements.length ? (
          <ul className="dec-el-cards">
            {d.elements.map((o) => {
              const x = stat(o.id);
              return (
                <li key={o.id}>
                  <Link href={`/repository/${o.id}`}>{loc(o.name, o.nameAr)}</Link> <TypeBadge type={o.typeKey} />
                  {x ? (
                    <dl>
                      <div><dt>{t('dec.impact.relationships')}</dt><dd>{fmtNumber(x.relationships)}</dd></div>
                      <div><dt>{t('dec.impact.dependents')}</dt><dd>{fmtNumber(x.dependents)}</dd></div>
                      <div><dt>{t('dec.impact.diagrams')}</dt><dd>{fmtNumber(x.diagrams)}</dd></div>
                    </dl>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : <Empty>{t('dec.elem.none')}</Empty>}
      </Collapsible>

      {!edit && d.status !== 'draft' ? (
        <Collapsible id="h-approvals" title={t('dec.s.approvals')}>
          <p className="lede">{t('dec.approvals.need', { have: fmtNumber(d.approvals.length), need: fmtNumber(d.required) })}</p>
          {d.approvals.length ? (
            <ul className="pick-list">{d.approvals.map((a) => <li key={a.userId}>{displayName(a.name, locale)} · {fmtDate(a.approvedAt)} {a.comment ? <span className="small">{a.comment}</span> : null}</li>)}</ul>
          ) : <Empty>{t('dec.approvals.none')}</Empty>}
        </Collapsible>
      ) : null}

      {!edit ? (
        <Collapsible id="h-history" title={t('dec.s.history')}>
          <ol className="timeline">
            {d.events.map((e) => (
              <li key={e.id}>
                <strong>{t(`dec.event.${e.action}`)}</strong> · {displayName(e.actorName ?? '', locale)} · {fmtDate(e.at)}
                {e.note ? <p className="small">{e.note}</p> : null}
              </li>
            ))}
          </ol>
        </Collapsible>
      ) : null}

      {act ? (
        <Dialog
          title={t(`dec.act.${act}`)}
          onClose={() => setAct(null)}
          actions={
            <>
              <Button onClick={() => setAct(null)}>{t('common.cancel')}</Button>
              <Button variant="primary" disabled={busy || (NOTE_REQUIRED.includes(act) && note.trim().length < 10)} onClick={() => run(act, note)}>{t('common.confirm')}</Button>
            </>
          }
        >
          <p className="lede">{t(`dec.note.${act}`)}</p>
          <Field label={t('dec.note')} hint={NOTE_REQUIRED.includes(act) ? t('dec.note.required') : undefined}>{(id) => <textarea id={id} className="field" rows={4} value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} />}</Field>
        </Dialog>
      ) : null}

      {discarding ? (
        <Dialog
          title={t('dec.act.discard')}
          onClose={() => setDiscarding(false)}
          actions={
            <>
              <Button onClick={() => setDiscarding(false)}>{t('common.cancel')}</Button>
              <Button variant="danger" disabled={busy} onClick={discard}>{t('common.delete')}</Button>
            </>
          }
        >
          <p>{t('dec.discard.body', { code: d.code })}</p>
          <p className="small">{t('dec.discard.note')}</p>
        </Dialog>
      ) : null}

      {replacing ? (
        <Dialog
          title={t('dec.act.supersede')}
          onClose={() => setReplacing(false)}
          actions={
            <>
              <Button onClick={() => setReplacing(false)}>{t('common.cancel')}</Button>
              <Button variant="primary" disabled={busy || !by} onClick={replace}>{t('common.confirm')}</Button>
            </>
          }
        >
          <p className="lede">{t('dec.supersede.pick')}</p>
          <Field label={t('dec.supersede.by')}>{(id) => <select id={id} className="field" value={by} onChange={(e) => setBy(e.target.value)}>
              <option value="">-</option>
              {candidates.map((c) => <option key={c.id} value={c.id}>{c.code}: {c.title}</option>)}
            </select>}</Field>
        </Dialog>
      ) : null}
    </>
  );
}
