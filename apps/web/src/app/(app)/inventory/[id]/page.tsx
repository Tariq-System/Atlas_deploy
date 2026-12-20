// @ts-nocheck
'use client';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { ItemFormDialog, STATUS_TONE } from '@/components/InventoryForm';
import { InventoryTrack } from '@/components/InventoryTrack';
import { InventorySuggestions } from '@/components/InventorySuggestions';
import { RemovalImpact } from '@/components/RemovalImpact';
import { Badge, Button, Dialog, Empty, ErrorBox, Field, Icon, Loading, PageHead, useErrorToast, useToast } from '@/components/ui';
import { api, useFetch } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { useI18n } from '@/i18n';

/** What a record says, in one line. */
function useSummary(type, refs) {
  const { t, loc } = useI18n();
  const nm = (id) => (id && refs[id] ? loc(refs[id].name, refs[id].nameAr) : '…');
  return (it) => {
    const p = it.payload ?? {};
    if (type === 'DATA') return p.name_ar || nm(it.targetObjectId) || t('inv.untitled');
    if (type === 'APPLICATION') return p.name || nm(it.targetObjectId) || t('inv.untitled');
    const j = p.journey_ref?.id ? nm(p.journey_ref.id) : p.journey_ref?.name;
    const s = p.stage_ref?.id ? nm(p.stage_ref.id) : p.stage_ref?.name;
    return [j, s].filter(Boolean).join(' › ') || t('inv.untitled');
  };
}

function Line({ label, children }) {
  if (children === null || children === undefined || children === '' || (Array.isArray(children) && !children.length)) return null;
  return (
    <div className="inv-line">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function ItemBody({ it, type, refs, enums, tpl, applied }) {
  const { t, loc, locale } = useI18n();
  const p = it.payload ?? {};
  const en = (list, code) => {
    const v = (enums[list] ?? []).find((x) => x.code === code);
    return v ? (locale === 'ar' ? v.ar : v.en) : null;
  };
  // an element that was in the repository and was deleted since is said so, instead of showing its identifier
  const nm = (id) => (id && String(id).startsWith('item:') ? t('inv.proposed') : id && refs[id] ? loc(refs[id].name, refs[id].nameAr) : id ? t('inv.deletedObject') : null);
  // a name proposed in the request: before the approval it is a proposal; after it, the element it became (with its link, if it still exists)
  const made = (name) => {
    const hit = (it.appliedIds ?? []).map((x) => refs[x]).find((o) => o && (o.name === name || o.nameAr === name));
    return applied ? (
      <>
        {hit ? <Link href={`/repository/${hit.id}`}>{name}</Link> : name} <Badge tone={hit ? 'success' : undefined}>{hit ? t('inv.createdOnApproval') : t('inv.createdThenDeleted')}</Badge>
      </>
    ) : (
      <>
        {name} <Badge tone="warning">{t('inv.proposed')}</Badge>
      </>
    );
  };
  const label = (k) => {
    const d = tpl.fields.find((f) => f.key === k);
    return d ? (locale === 'ar' ? d.label.ar : d.label.en) : k;
  };
  const cur = it.targetObjectId ? refs[it.targetObjectId] : null;
  // for an update: what the repository holds now next to what is proposed
  const diff = (k, now, next) =>
    it.operation === 'UPDATE' && next && now !== next ? (
      <span className="inv-diff"><del>{now || '—'}</del> → <ins>{next}</ins></span>
    ) : (
      next
    );
  if (type === 'DATA')
    return (
      <dl className="inv-lines">
        <Line label={label('name_ar')}>{p.name_ar || nm(it.targetObjectId)}</Line>
        <Line label={label('description_ar')}>{diff('d', cur?.description, p.description_ar)}</Line>
        <Line label={label('classification')}>{diff('c', en('CLASSIFICATION', (cur?.attributes?.classification_level ?? '').toUpperCase()), en('CLASSIFICATION', p.classification))}</Line>
        <Line label={label('source_ref')}>{nm(p.source_ref)}</Line>
        {(p.attributes ?? []).length ? (
          <div className="inv-line">
            <dt>{t('inv.attributes')}</dt>
            <dd>
              <ul className="inv-attr-list">
                {p.attributes.map((a, i) => (
                  <li key={i}>
                    <b>{a.attribute_name_ar}</b>
                    <span>{a.attribute_description}</span>
                    {a.data_type ? <Badge>{en('DATA_TYPE', a.data_type)}</Badge> : null}
                    {a.attribute_classification ? <Badge tone="warning">{en('CLASSIFICATION', a.attribute_classification)}</Badge> : null}
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        ) : null}
      </dl>
    );
  if (type === 'EXPERIENCE')
    return (
      <dl className="inv-lines">
        <Line label={label('journey_ref')}>{p.journey_ref?.id ? nm(p.journey_ref.id) : p.journey_ref?.name ? made(p.journey_ref.name) : null}</Line>
        <Line label={label('stage_ref')}>{p.stage_ref?.id ? nm(p.stage_ref.id) : p.stage_ref?.name ? made(p.stage_ref.name) : null}</Line>
        <Line label={label('gap_description')}>{p.gap_description}</Line>
        <Line label={label('improvement_description')}>{p.improvement_description}</Line>
        <Line label={label('expected_impact')}>{en('IMPACT', p.expected_impact)}</Line>
        <Line label={label('feasibility')}>{en('FEASIBILITY', p.feasibility)}</Line>
        <Line label={label('priority')}>{en('PRIORITY', p.priority)}</Line>
        <Line label={label('service_ref')}>{nm(p.service_ref)}</Line>
      </dl>
    );
  return (
    <dl className="inv-lines">
      <Line label={label('name')}>{p.name || nm(it.targetObjectId)}</Line>
      <Line label={label('description')}>{diff('d', cur?.description, p.description)}</Line>
      <Line label={label('application_category')}>{diff('c', en('APP_CATEGORY', (cur?.attributes?.app_category ?? '').toUpperCase()), en('APP_CATEGORY', p.application_category))}</Line>
      <Line label={label('technical_owner_id')}>{nm(p.technical_owner_id)}</Line>
      <Line label={label('criticality')}>{diff('k', en('CRITICALITY', (cur?.attributes?.criticality ?? '').toUpperCase()), en('CRITICALITY', p.criticality))}</Line>
      <Line label={label('lifecycle_status')}>{diff('l', en('LIFECYCLE', (cur?.attributes?.app_status ?? '').toUpperCase()), en('LIFECYCLE', p.lifecycle_status))}</Line>
      <Line label={label('provider_refs')}>{(p.provider_refs ?? []).map((r) => nm(r)).join('، ')}</Line>
      <Line label={label('consumer_refs')}>{(p.consumer_refs ?? []).map((r) => nm(r)).join('، ')}</Line>
    </dl>
  );
}

export default function InventoryRequestPage() {
  const { id } = useParams();
  const { t, loc, fmtDate, fmtDateTime, fmtNumber } = useI18n();
  const { toast } = useToast();
  const { typeName } = useCatalog();
  const onError = useErrorToast();
  const res = useFetch(`/inventory/requests/${id}`);
  const lookups = useFetch('/inventory/lookups');
  const [form, setForm] = useState(null); // { item }
  const [dialog, setDialog] = useState(null); // 'return' | 'extend' | 'reassign' | 'noitems'
  const [text, setText] = useState('');
  const [date, setDate] = useState('');
  const [who, setWho] = useState('');
  const [people, setPeople] = useState([]);
  const [busy, setBusy] = useState(false);
  const [impact, setImpact] = useState(null);
  const [withObjects, setWith] = useState(false);
  const [force, setForce] = useState([]);
  const router = useRouter();
  const r = res.data;
  const type = r?.templateType;
  const tpl = lookups.data?.templates.find((x) => x.type === type);
  const enums = lookups.data?.enums ?? {};
  const summary = useSummary(type, r?.refs ?? {});
  if (res.loading && !r) return <Loading />;
  if (res.error) return <ErrorBox error={res.error} onRetry={res.reload} />;
  if (!r || !tpl) return <Loading />;
  const min = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const errorsOf = (itemId) => r.errors.filter((e) => e.itemId === itemId);
  // the name of the field in the words of the template, never its key
  const fieldLabel = (field) => {
    const key = field.replace(/^attributes\.\d+\./, '');
    if (key === 'target') return t('inv.field.target');
    const d = tpl.fields.find((f) => f.key === key);
    return d ? loc(d.label.en, d.label.ar) : key;
  };

  async function run(path, body, done) {
    setBusy(true);
    try {
      await api(`/inventory/requests/${id}${path}`, { method: 'POST', body: body ?? {} });
      toast(done);
      setDialog(null);
      setText('');
      setDate('');
      res.reload();
    } catch (x) {
      if (x?.params?.errors) res.reload();
      onError(x);
    } finally {
      setBusy(false);
    }
  }
  async function removeItem(itemId) {
    if (!window.confirm(t('inv.confirmDeleteRecord'))) return;
    try {
      await api(`/inventory/requests/${id}/items/${itemId}`, { method: 'DELETE' });
      res.reload();
    } catch (x) {
      onError(x);
    }
  }
  async function openDelete() {
    try {
      setImpact(await api(`/inventory/requests/${id}/deletion-impact`));
      setWith(false);
      setForce([]);
      setDialog('delete');
    } catch (x) {
      onError(x);
    }
  }
  async function doDelete() {
    setBusy(true);
    try {
      const res = await api(`/inventory/requests/${id}${withObjects ? `?withObjects=1${force.length ? `&force=${force.join(',')}` : ''}` : ''}`, { method: 'DELETE' });
      toast(withObjects ? t('inv.deletedWith', { n: res.number, a: res.elementsDeleted.length, b: res.elementsKept.length }) : t('inv.deletedOnly', { n: res.number }));
      router.push('/inventory');
    } catch (x) {
      onError(x);
      setBusy(false);
    }
  }
  async function openReassign() {
    try {
      setPeople(await api(`/inventory/recipients?departmentId=${r.departmentId}`));
      setDialog('reassign');
    } catch (x) {
      onError(x);
    }
  }
  const a = r.actions;
  const sorted = r.items;
  const typeLabel = loc(tpl.name.en, tpl.name.ar);

  return (
    <>
      <nav aria-label={t('common.breadcrumb')} className="small">
        <Link href="/inventory">{t('inv.title')}</Link> / {r.code}
      </nav>
      <PageHead
        eyebrow={r.code}
        title={`${typeLabel} — ${loc(r.departmentNameEn, r.departmentNameAr)}`}
        lede={loc(tpl.produces.en, tpl.produces.ar)}
        actions={
          <>
            <Badge tone={STATUS_TONE[r.status]}>{t(`inv.status.${r.status}`)}</Badge>
            {r.overdue ? <Badge tone="danger">{t('inv.overdue')}</Badge> : null}
          </>
        }
      />
      <InventoryTrack request={r} />

      {r.status === 'RETURNED' && r.returnNotes ? (
        <div className="banner" data-tone="warning" role="note">
          <p><b>{t('inv.returnNotes')}:</b> {r.returnNotes}</p>
        </div>
      ) : null}
      {r.overdue && a.fill ? (
        <div className="banner" data-tone="danger" role="alert"><p>{t('inv.overdueNote')}</p></div>
      ) : null}

      <section className="inv-meta">
        <div><span>{t('inv.recipient')}</span><b>{r.recipientName.split(',')[0]}</b></div>
        <div><span>{t('inv.sentBy')}</span><b>{r.sentByName ? r.sentByName.split(',')[0] : r.createdByName.split(',')[0]}</b></div>
        <div><span>{t('inv.dueAt')}</span><b>{fmtDate(r.dueAt)}</b></div>
        <div><span>{t('inv.version')}</span><b>{fmtNumber(r.submitCount)}</b></div>
        {r.reviewAt ? <div><span>{t('inv.reviewAt')}</span><b>{fmtDate(r.reviewAt)}</b></div> : null}
        {r.instructions ? <div className="inv-meta-wide"><span>{t('inv.instructions')}</span><p>{r.instructions}</p></div> : null}
      </section>

      <div className="inv-actions">
        {a.send ? <Button variant="primary" disabled={busy} onClick={() => run('/send', {}, t('inv.sent'))}><Icon name="inbox" /> {t('inv.send')}</Button> : null}
        {a.fill ? <Button variant="primary" onClick={() => setForm({ item: null })}><Icon name="plus" /> {t('inv.addRecord')}</Button> : null}
        {a.fill && r.items.length === 0 ? <Button onClick={() => { setText(r.noItemsReason ?? ''); setDialog('noitems'); }}>{t('inv.noItems')}</Button> : null}
        {a.submit ? <Button variant="primary" disabled={busy} onClick={() => run('/submit', {}, t('inv.submitted'))}><Icon name="check" /> {t('inv.submit')}</Button> : null}
        {a.review ? <Button variant="primary" disabled={busy || r.errors.length > 0} onClick={() => run('/approve', {}, t('inv.applied'))}><Icon name="check" /> {t('inv.approve')}</Button> : null}
        {a.review ? <Button onClick={() => setDialog('return')}>{t('inv.return')}</Button> : null}
        {a.extend ? <Button onClick={() => setDialog('extend')}>{t('inv.extend')}</Button> : null}
        {a.reassign ? <Button onClick={openReassign}>{t('inv.reassign')}</Button> : null}
        {a.delete ? <Button variant="danger" onClick={openDelete}><Icon name="trash" /> {t('inv.delete')}</Button> : null}
      </div>
      {a.fill && r.errors.length > 0 ? <p className="inv-hint">{t('inv.fixBeforeSubmit', { n: fmtNumber(new Set(r.errors.map((e) => e.itemId)).size) })}</p> : null}
      {a.review && r.errors.length > 0 ? <p className="inv-hint">{t('inv.reviewErrors')}</p> : null}

      <h2 className="inv-h2">{t('inv.records')} <span className="inv-count">{fmtNumber(sorted.length)}</span></h2>
      {sorted.length === 0 ? (
        r.noItemsReason ? (
          <div className="banner" data-tone="info"><p><b>{t('inv.noItemsDeclared')}:</b> {r.noItemsReason}</p></div>
        ) : (
          <Empty>{t('inv.noRecords')}</Empty>
        )
      ) : (
        <ul className="inv-items">
          {sorted.map((it, i) => {
            const errs = errorsOf(it.id);
            return (
              <li key={it.id} className="inv-item" data-bad={errs.length ? '1' : undefined}>
                <header>
                  <span className="inv-item-n">{fmtNumber(i + 1)}</span>
                  <b>{summary(it)}</b>
                  <Badge tone={it.operation === 'CREATE' ? 'success' : it.operation === 'LINK' ? 'info' : 'accent'}>{t(`inv.op.${it.operation}`)}</Badge>
                  {errs.length ? <Badge tone="danger">{t('inv.problems', { n: fmtNumber(errs.length) })}</Badge> : <Badge tone="success">{t('inv.ready')}</Badge>}
                  {a.fill ? (
                    <span className="inv-item-actions">
                      <Button size="sm" onClick={() => setForm({ item: it })}><Icon name="edit" /> {t('common.edit')}</Button>
                      <Button size="sm" variant="danger" onClick={() => removeItem(it.id)}><Icon name="trash" /></Button>
                    </span>
                  ) : null}
                </header>
                <ItemBody it={it} type={type} refs={r.refs} enums={enums} tpl={tpl} applied={r.status === 'APPLIED'} />
                {errs.length ? (
                  <ul className="inv-item-errors">
                    {errs.map((e, k) => <li key={k}><b>{fieldLabel(e.field)}</b>: {t(`inv.err.${e.code}`)}</li>)}
                  </ul>
                ) : null}
                {r.status === 'APPLIED' && it.appliedIds?.length ? (
                  <p className="inv-created">
                    {t('inv.createdObjects')}: {it.appliedIds.map((oid) => (r.refs[oid] ? <Link key={oid} href={`/repository/${oid}`}>{loc(r.refs[oid].name, r.refs[oid].nameAr)}</Link> : <span key={oid} className="inv-gone" title={t('inv.deletedObjectHint')}>{t('inv.deletedObject')}</span>))}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {a.suggest ? <InventorySuggestions requestId={id} /> : null}

      <h2 className="inv-h2">{t('inv.history')}</h2>
      <ol className="inv-events">
        {r.events.map((e) => (
          <li key={e.id}>
            <span className="inv-dot" />
            <div>
              <b>{t(`inv.event.${e.action}`)}</b>{e.toStatus && e.toStatus !== e.fromStatus ? <> · <Badge tone={STATUS_TONE[e.toStatus]}>{t(`inv.status.${e.toStatus}`)}</Badge></> : null}
              <small>{e.actorName ? e.actorName.split(',')[0] : ''} · {fmtDateTime(e.at)}</small>
              {e.notes ? <p>{e.notes}</p> : null}
              {e.details?.due && e.details?.previousDue ? <p className="inv-hint">{fmtDate(e.details.previousDue)} → {fmtDate(e.details.due)}</p> : null}
            </div>
          </li>
        ))}
      </ol>

      {form ? (
        <ItemFormDialog
          request={r}
          template={tpl}
          enums={enums}
          item={form.item}
          others={r.items}
          refs={r.refs}
          errors={form.item ? errorsOf(form.item.id) : []}
          onClose={() => setForm(null)}
          onSaved={() => {
            setForm(null);
            res.reload();
          }}
        />
      ) : null}

      {dialog === 'noitems' ? (
        <Dialog title={t('inv.noItems')} onClose={() => setDialog(null)} actions={<><Button onClick={() => setDialog(null)}>{t('common.cancel')}</Button><Button variant="primary" disabled={busy || text.trim().length < 10} onClick={async () => { setBusy(true); try { await api(`/inventory/requests/${id}/no-items`, { method: 'PUT', body: { reason: text } }); setDialog(null); res.reload(); } catch (x) { onError(x); } finally { setBusy(false); } }}>{t('common.save')}</Button></>}>
          <p className="small">{t('inv.noItemsHint')}</p>
          <Field label={t('inv.noItemsReason')}>{(fid) => <textarea id={fid} className="field" rows={4} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />}</Field>
        </Dialog>
      ) : null}
      {dialog === 'return' ? (
        <Dialog title={t('inv.return')} onClose={() => setDialog(null)} actions={<><Button onClick={() => setDialog(null)}>{t('common.cancel')}</Button><Button variant="primary" disabled={busy || text.trim().length < 10 || (r.overdue && !date)} onClick={() => run('/return', { notes: text, newDueAt: date || undefined }, t('inv.returned'))}>{t('inv.return')}</Button></>}>
          <Field label={t('inv.returnNotes')} hint={t('inv.returnNotesHint')}>{(fid) => <textarea id={fid} className="field" rows={4} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />}</Field>
          <Field label={t('inv.newDue')} hint={new Date(r.dueAt) < new Date() ? t('inv.newDueRequired') : t('inv.newDueOptional')}>{(fid) => <input id={fid} type="date" className="field" min={min} value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
        </Dialog>
      ) : null}
      {dialog === 'extend' ? (
        <Dialog title={t('inv.extend')} onClose={() => setDialog(null)} actions={<><Button onClick={() => setDialog(null)}>{t('common.cancel')}</Button><Button variant="primary" disabled={busy || !date} onClick={() => run('/extend', { dueAt: date, note: text }, t('inv.extended'))}>{t('inv.extend')}</Button></>}>
          <Field label={t('inv.newDue')}>{(fid) => <input id={fid} type="date" className="field" min={min} value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
          <Field label={t('inv.extendNote')}>{(fid) => <input id={fid} className="field" maxLength={500} value={text} onChange={(e) => setText(e.target.value)} />}</Field>
        </Dialog>
      ) : null}
      {dialog === 'delete' && impact ? (
        <Dialog
          title={t('inv.delete')}
          onClose={() => setDialog(null)}
          actions={<><Button onClick={() => setDialog(null)}>{t('common.cancel')}</Button><Button variant="danger" disabled={busy} onClick={doDelete}><Icon name="trash" /> {t('inv.deleteConfirm')}</Button></>}
        >
          <p>{t('inv.deleteBody', { n: impact.number, records: fmtNumber(impact.records) })}</p>
          {impact.status === 'APPLIED' ? <RemovalImpact objects={impact.objects} withObjects={withObjects} setWith={setWith} force={force} setForce={setForce} /> : null}
        </Dialog>
      ) : null}
      {dialog === 'reassign' ? (
        <Dialog title={t('inv.reassign')} onClose={() => setDialog(null)} actions={<><Button onClick={() => setDialog(null)}>{t('common.cancel')}</Button><Button variant="primary" disabled={busy || !who} onClick={() => run('/reassign', { recipientUserId: who }, t('inv.reassigned'))}>{t('inv.reassign')}</Button></>}>
          <Field label={t('inv.recipient')}>{(fid) => (
            <select id={fid} className="field" value={who} onChange={(e) => setWho(e.target.value)}>
              <option value="">{t('inv.choose')}</option>
              {people.filter((u) => u.id !== r.recipientId).map((u) => <option key={u.id} value={u.id}>{u.name.split(',')[0]}</option>)}
            </select>
          )}</Field>
        </Dialog>
      ) : null}
    </>
  );
}
