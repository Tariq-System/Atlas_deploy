// @ts-nocheck
'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { TypeBadge } from '@/components/common';
import { Badge, Button, Dialog, Empty, ErrorBox, Field, Icon, Loading, PageHead, useErrorToast, useToast } from '@/components/ui';
import { api, useFetch } from '@/lib/api';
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
  const { t, loc, fmtNumber, fmtDate } = useI18n();
  const { toast } = useToast();
  const onError = useErrorToast();
  const res = useFetch(`/decisions/${id}`);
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

  const blocks = d.checks.filter((c) => c.severity === 'block');
  const warns = d.checks.filter((c) => c.severity === 'warn');
  const s = d.sensitivity;
  const matrix = !edit && d.criteria.length > 0 && d.options.length > 0;

  return (
    <>
      <PageHead
        eyebrow={`${d.code} · ${t('nav.decisions')}`}
        title={edit ? form.title || d.title : d.title}
        lede={`${t(`dec.status.${d.status}`)} · ${d.createdByName}`}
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
      </div>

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
        <section className="section" aria-labelledby="h-checks">
          <h2 id="h-checks">{t('dec.s.checks')}</h2>
          {!blocks.length && !warns.length ? <p className="check-ok">{t('dec.checks.ok')}</p> : null}
          {blocks.length ? <p className="lede">{t('dec.checks.block')}</p> : null}
          <ul className="check-list">
            {blocks.map((c) => <li key={c.code} data-tone="danger">{t(`dec.v.${c.code}`)} <span className="small">({c.rule})</span></li>)}
            {warns.map((c) => <li key={c.code} data-tone="warning">{t(`dec.v.${c.code}`)} <span className="small">({c.rule})</span></li>)}
          </ul>
        </section>
      ) : null}

      <section className="section" aria-labelledby="h-main">
        <h2 id="h-main">{t('dec.s.decision')}</h2>
        {edit ? (
          <div className="form-grid">
            <Field label={t('dec.f.title')}>{(id) => <input id={id} className="field" value={form.title} maxLength={200} onChange={(e) => set({ title: e.target.value })} />}</Field>
            <Field label={t('dec.phase')}>{(id) => <select id={id} className="field" value={form.admPhase} onChange={(e) => set({ admPhase: e.target.value })}>
                <option value="">-</option>
                {PHASES.map((p) => <option key={p} value={p}>{t(`dec.phase.${p}`)}</option>)}
              </select>}</Field>
            <Field label={t('dec.revisit')} hint={t('dec.revisit.hint')}>{(id) => <input id={id} type="date" className="field" value={form.revisitDate} onChange={(e) => set({ revisitDate: e.target.value })} />}</Field>
            <label className="check-row"><input type="checkbox" checked={form.structural} onChange={(e) => set({ structural: e.target.checked })} /> {t('dec.f.structural')}</label>
            <Field label={t('dec.s.context')} hint={t('dec.context.hint')}>{(id) => <textarea id={id} className="field" rows={3} value={form.context} onChange={(e) => set({ context: e.target.value })} />}</Field>
            <Field label={t('dec.s.decision')} hint={t('dec.decision.hint')}>{(id) => <textarea id={id} className="field" rows={2} value={form.decision} onChange={(e) => set({ decision: e.target.value })} />}</Field>
            <Field label={t('dec.s.rationale')}>{(id) => <textarea id={id} className="field" rows={4} value={form.rationale} onChange={(e) => set({ rationale: e.target.value })} />}</Field>
            <Field label={t('dec.s.tradeoffs')} hint={t('dec.tradeoffs.hint')}>{(id) => <textarea id={id} className="field" rows={3} value={form.tradeoffs} onChange={(e) => set({ tradeoffs: e.target.value })} />}</Field>
            <Field label={t('dec.s.consequences')}>{(id) => <textarea id={id} className="field" rows={3} value={form.consequences} onChange={(e) => set({ consequences: e.target.value })} />}</Field>
            <fieldset className="check-group">
              <legend>{t('dec.s.characteristics')}</legend>
              {CHARS.map((c) => (
                <label key={c} className="check-row">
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
      </section>

      <section className="section" aria-labelledby="h-options">
        <h2 id="h-options">{t('dec.s.options')}</h2>
        {edit ? (
          <>
            {form.options.map((o, i) => (
              <div className="bunyan-surface dec-option" key={i}>
                <Field label={`${t('dec.opt.name')} ${fmtNumber(i + 1)}`}>{(id) => <input id={id} className="field" value={o.name} maxLength={120} onChange={(e) => setOption(i, { name: e.target.value })} />}</Field>
                <Field label={t('dec.opt.desc')}>{(id) => <textarea id={id} className="field" rows={2} value={o.description} onChange={(e) => setOption(i, { description: e.target.value })} />}</Field>
                <Field label={t('dec.opt.consequences')}>{(id) => <textarea id={id} className="field" rows={2} value={o.consequences} onChange={(e) => setOption(i, { consequences: e.target.value })} />}</Field>
                {form.options.length > 2 ? <Button size="sm" onClick={() => set({ options: form.options.filter((_, j) => j !== i) })}><Icon name="trash" /> {t('dec.opt.remove')}</Button> : null}
              </div>
            ))}
            {form.options.length < 8 ? <Button onClick={() => set({ options: [...form.options, { ...EMPTY_OPTION }] })}><Icon name="plus" /> {t('dec.opt.add')}</Button> : null}
          </>
        ) : opts.length ? (
          <ol className="dec-options">
            {opts.map((o, i) => (
              <li key={i}>
                <strong>{o.name}</strong>: {o.description} {o.consequences ? <span className="small">{t('dec.opt.consequences')}: {o.consequences}</span> : null}
              </li>
            ))}
          </ol>
        ) : <Empty>{t('dec.opt.none')}</Empty>}
      </section>

      <section className="section" aria-labelledby="h-compare">
        <h2 id="h-compare">{t('dec.s.comparison')}</h2>
        <p className="lede">{t('dec.compare.hint')}</p>
        {edit ? (
          <>
            {form.criteria.map((c, k) => (
              <div className="dec-crit" key={k}>
                <input className="field" aria-label={t('dec.crit.name')} placeholder={t('dec.crit.name')} value={c.name} maxLength={120} onChange={(e) => set({ criteria: form.criteria.map((x, j) => (j === k ? { ...x, name: e.target.value } : x)) })} />
                <input className="field dec-weight" type="number" step="0.05" min="0" max="1" aria-label={t('dec.crit.weight')} value={c.weight} onChange={(e) => set({ criteria: form.criteria.map((x, j) => (j === k ? { ...x, weight: e.target.value } : x)) })} />
                <Button size="sm" onClick={() => removeCriterion(k)} aria-label={t('dec.crit.remove')}><Icon name="trash" /></Button>
              </div>
            ))}
            {form.criteria.length ? <p className="small" data-tone={Math.abs(weightSum - 1) > 0.001 ? 'danger' : undefined}>{t('dec.crit.sum', { n: fmtNumber(Math.round(weightSum * 1000) / 1000) })}</p> : null}
            <div className="dec-bar">
              {form.criteria.length < 8 ? <Button onClick={addCriterion}><Icon name="plus" /> {t('dec.crit.add')}</Button> : null}
              {form.criteria.length > 1 ? <Button onClick={evenWeights}>{t('dec.crit.even')}</Button> : null}
            </div>
            {form.criteria.length ? (
              <div className="bunyan-surface table-scroll">
                <table className="data-table">
                  <caption className="impact-cap">{t('dec.score.hint')}</caption>
                  <thead>
                    <tr><th scope="col">{t('dec.s.options')}</th>{form.criteria.map((c, k) => <th key={k} scope="col">{c.name || fmtNumber(k + 1)}</th>)}</tr>
                  </thead>
                  <tbody>
                    {form.options.map((o, i) => (
                      <tr key={i}>
                        <th scope="row">{o.name || fmtNumber(i + 1)}</th>
                        {form.criteria.map((c, k) => (
                          <td key={k}>
                            <select className="field" aria-label={`${o.name} / ${c.name}`} value={o.scores?.[k] ?? 3} onChange={(e) => setScore(i, k, e.target.value)}>
                              {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{fmtNumber(n)}</option>)}
                            </select>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </>
        ) : matrix ? (
          <>
            <div className="bunyan-surface table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">{t('dec.s.options')}</th>
                    {d.criteria.map((c, k) => <th key={k} scope="col">{c.name} ({fmtNumber(c.weight)})</th>)}
                    <th scope="col">{t('dec.total')}</th>
                  </tr>
                </thead>
                <tbody>
                  {d.options.map((o, i) => (
                    <tr key={i}>
                      <th scope="row">{o.name} {s && s.winner === i ? <Badge tone="success">{t('dec.winner')}</Badge> : null}</th>
                      {d.criteria.map((c, k) => <td key={k}>{fmtNumber(o.scores?.[k] ?? 0)}</td>)}
                      <td><strong>{s ? fmtNumber(s.totals[i].total) : '-'}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {s ? (
              <p className="small" data-tone={s.stable ? 'success' : 'warning'}>
                {s.stable ? t('dec.sens.stable') : t('dec.sens.flips', { n: fmtNumber(s.flips.length) })} {t('dec.sens.margin', { n: fmtNumber(Math.round(s.margin * 100)) })}
              </p>
            ) : null}
          </>
        ) : <Empty>{t('dec.compare.none')}</Empty>}
      </section>

      <section className="section" aria-labelledby="h-elements">
        <h2 id="h-elements">{t('dec.s.elements')}</h2>
        {edit ? (
          <>
            <Field label={t('dec.elem.search')}>{(id) => <input id={id} className="field" type="search" value={pick} onChange={(e) => setPick(e.target.value)} placeholder={t('dec.elem.search')} />}</Field>
            {found.length ? (
              <ul className="pick-list">
                {found.filter((o) => !form.elements.some((e) => e.id === o.id)).map((o) => (
                  <li key={o.id}>
                    <Button size="sm" onClick={() => { set({ elements: [...form.elements, o] }); setPick(''); }}><Icon name="plus" /> {loc(o.name, o.nameAr)}</Button>
                  </li>
                ))}
              </ul>
            ) : null}
            <ul className="pick-list">
              {form.elements.map((o) => (
                <li key={o.id}>{loc(o.name, o.nameAr)} <TypeBadge type={o.typeKey} /> <Button size="sm" aria-label={t('dec.opt.remove')} onClick={() => set({ elements: form.elements.filter((e) => e.id !== o.id) })}><Icon name="close" /></Button></li>
              ))}
            </ul>
          </>
        ) : d.elements.length ? (
          <ul className="pick-list">
            {d.elements.map((o) => <li key={o.id}><Link href={`/repository/${o.id}`}>{loc(o.name, o.nameAr)}</Link> <TypeBadge type={o.typeKey} /></li>)}
          </ul>
        ) : <Empty>{t('dec.elem.none')}</Empty>}
      </section>

      {!edit && d.status !== 'draft' ? (
        <section className="section" aria-labelledby="h-approvals">
          <h2 id="h-approvals">{t('dec.s.approvals')}</h2>
          <p className="lede">{t('dec.approvals.need', { have: fmtNumber(d.approvals.length), need: fmtNumber(d.required) })}</p>
          {d.approvals.length ? (
            <ul className="pick-list">{d.approvals.map((a) => <li key={a.userId}>{a.name} · {fmtDate(a.approvedAt)} {a.comment ? <span className="small">{a.comment}</span> : null}</li>)}</ul>
          ) : <Empty>{t('dec.approvals.none')}</Empty>}
        </section>
      ) : null}

      {!edit ? (
        <section className="section" aria-labelledby="h-history">
          <h2 id="h-history">{t('dec.s.history')}</h2>
          <ol className="timeline">
            {d.events.map((e) => (
              <li key={e.id}>
                <strong>{t(`dec.event.${e.action}`)}</strong> · {e.actorName} · {fmtDate(e.at)}
                {e.note ? <p className="small">{e.note}</p> : null}
              </li>
            ))}
          </ol>
        </section>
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
