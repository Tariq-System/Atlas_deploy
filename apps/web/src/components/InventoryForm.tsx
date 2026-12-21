// @ts-nocheck
'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Badge, Button, Dialog, Icon, useErrorToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useI18n } from '@/i18n';

/**
 * The form of one record of the current-state inventory. It is drawn from the definition of the template that the server gives (labels,
 * classes M/R/O/C, closed lists, help text), so the form and the server never disagree about what a field is.
 */

export const STATUS_TONE = { DRAFT: undefined, SENT: 'info', IN_PROGRESS: 'accent', UNDER_REVIEW: 'warning', RETURNED: 'danger', APPLIED: 'success' };
const CLS_TONE = { M: 'danger', R: 'warning', O: undefined, C: 'info' };

/** A dropdown over the repository: type to search, pick one (or many). Stores the identifiers, never free text. */
export function RefSelect({ kind, value, onChange, multi = false, parentId, exclude = [], proposals = [], disabled, placeholder, id, invalid, onNew }) {
  const { t, loc } = useI18n();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState([]);
  const [names, setNames] = useState({});
  const box = useRef(null);
  const values = multi ? value ?? [] : value ? [value] : [];
  // what was typed is only a search, never a value: it becomes a proposal when the person moves on without choosing
  const typed = useRef('');
  typed.current = q;
  const asNew = useRef(onNew);
  asNew.current = onNew;

  const label = (v) => {
    if (typeof v === 'string' && v.startsWith('item:')) return proposals.find((p) => p.value === v)?.label ?? t('inv.proposed');
    const n = names[v];
    return n ? loc(n.name, n.nameAr) : '…';
  };

  // names of the values already chosen (they come back from the same search, by identifier)
  useEffect(() => {
    const missing = values.filter((v) => typeof v === 'string' && !v.startsWith('item:') && !names[v]);
    missing.forEach((v) => {
      api(`/inventory/search?kind=${kind}&q=${encodeURIComponent(v)}${parentId ? `&parentId=${parentId}` : ''}`)
        .then((r) => setNames((cur) => ({ ...cur, [v]: r[0] ?? { name: v, nameAr: v } })))
        .catch(() => setNames((cur) => ({ ...cur, [v]: { name: v, nameAr: v } })));
    });
  }, [values.join('|')]);

  useEffect(() => {
    if (!open) return;
    const tm = setTimeout(() => {
      api(`/inventory/search?kind=${kind}&q=${encodeURIComponent(q)}${parentId ? `&parentId=${parentId}` : ''}`)
        .then((r) => {
          setRows(r);
          setNames((cur) => ({ ...cur, ...Object.fromEntries(r.map((x) => [x.id, x])) }));
        })
        .catch(() => setRows([]));
    }, 200);
    return () => clearTimeout(tm);
  }, [q, open, kind, parentId]);

  useEffect(() => {
    const off = (e) => {
      if (box.current && !box.current.contains(e.target)) {
        setOpen(false);
        const text = typed.current.trim();
        if (text && asNew.current) {
          asNew.current(text);
          setQ('');
        }
      }
    };
    document.addEventListener('mousedown', off);
    return () => document.removeEventListener('mousedown', off);
  }, []);

  const pick = (v) => {
    if (multi) onChange(values.includes(v) ? values : [...values, v]);
    else {
      onChange(v);
      setOpen(false);
    }
    setQ('');
  };
  const shown = rows.filter((r) => !exclude.includes(r.id) && !values.includes(r.id));
  const props = proposals.filter((p) => !values.includes(p.value) && !exclude.includes(p.value));

  return (
    <div className="inv-ref" ref={box} data-invalid={invalid ? '1' : undefined}>
      <div className="inv-ref-box" onClick={() => !disabled && setOpen(true)}>
        {values.map((v) => (
          <span key={v} className="inv-chip" data-proposed={String(v).startsWith('item:') ? '1' : undefined}>
            {label(v)}
            {!disabled ? (
              <button type="button" aria-label={t('common.delete')} onClick={(e) => { e.stopPropagation(); onChange(multi ? values.filter((x) => x !== v) : null); }}>
                ×
              </button>
            ) : null}
          </span>
        ))}
        {(multi || !values.length) && !disabled ? (
          <input
            id={id}
            className="inv-ref-input"
            value={q}
            placeholder={values.length ? '' : placeholder ?? t('inv.searchPlaceholder')}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(true);
            }}
            autoComplete="off"
          />
        ) : null}
      </div>
      {open && !disabled ? (
        <div className="inv-ref-list" role="listbox">
          {shown.map((r) => (
            <button type="button" role="option" key={r.id} onClick={() => pick(r.id)}>
              <b>{loc(r.name, r.nameAr)}</b>
              <small>{loc(r.typeNameEn, r.typeNameAr) || r.typeKey}</small>
            </button>
          ))}
          {onNew && q.trim() ? (
            <button type="button" role="option" className="inv-ref-new" onClick={() => { onNew(q.trim()); setQ(''); setOpen(false); }}>
              <b>+ {t('inv.proposeThis', { name: q.trim() })}</b>
              <small>{t('inv.proposed')}</small>
            </button>
          ) : null}
          {props.length ? <p className="inv-ref-group">{t('inv.proposedGroup')}</p> : null}
          {props.map((p) => (
            <button type="button" role="option" key={p.value} onClick={() => pick(p.value)}>
              <b>{p.label}</b>
              <small>{t('inv.proposed')}</small>
            </button>
          ))}
          {!shown.length && !props.length && !(onNew && q.trim()) ? <p className="inv-ref-empty">{t('inv.noResults')}</p> : null}
        </div>
      ) : null}
    </div>
  );
}

/** Pick an existing record, or switch the same field to proposing a new name (never a free value inside the list). */
function RefOrNew({ kind, value, onChange, parentId, disabled, forceNew, invalid, id }) {
  const { t } = useI18n();
  const isNew = forceNew || (value && value.name !== undefined);
  return (
    <div className="inv-ron">
      {isNew ? (
        <input id={id} className="field" value={value?.name ?? ''} maxLength={200} disabled={disabled} onChange={(e) => onChange(e.target.value ? { name: e.target.value } : { name: '' })} placeholder={t('inv.newNamePlaceholder')} data-invalid={invalid ? '1' : undefined} />
      ) : (
        <RefSelect id={id} kind={kind} value={value?.id ?? null} parentId={parentId} disabled={disabled} invalid={invalid} onChange={(v) => onChange(v ? { id: v } : null)} onNew={(text) => onChange({ name: text })} />
      )}
      {!disabled && !forceNew ? (
        <button type="button" className="inv-link" onClick={() => onChange(isNew ? null : { name: '' })}>
          {isNew ? t('inv.pickExisting') : t('inv.proposeNew')}
        </button>
      ) : null}
      {isNew ? <Badge tone="warning">{t('inv.proposed')}</Badge> : null}
    </div>
  );
}

function FieldRow({ def, locale, error, children, templateType, wide }) {
  const { t } = useI18n();
  const [help, setHelp] = useState(null);
  const [busy, setBusy] = useState(false);
  const label = locale === 'ar' ? def.label.ar : def.label.en;
  const ask = async () => {
    setBusy(true);
    try {
      const r = await api('/inventory/explain', { method: 'POST', body: { templateType, field: def.key, locale } });
      setHelp({ text: r.text, ai: r.ai });
    } catch {
      setHelp({ text: locale === 'ar' ? def.help.ar : def.help.en, ai: false });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="inv-field" data-wide={wide ? '1' : undefined} data-invalid={error ? '1' : undefined}>
      <div className="inv-field-head">
        <label>{label}</label>
        <Badge tone={CLS_TONE[def.cls]} title={t(`inv.cls.${def.cls}.hint`)}>
          {t(`inv.cls.${def.cls}`)}
        </Badge>
        <button type="button" className="inv-help" aria-label={t('inv.explain')} title={t('inv.explain')} onClick={() => (help ? setHelp(null) : setHelp({ text: locale === 'ar' ? def.help.ar : def.help.en, ai: false }))}>
          ?
        </button>
      </div>
      {children}
      {error ? <p className="inv-err" role="alert">{t(`inv.err.${error}`)}</p> : null}
      {help ? (
        <p className="inv-helptext">
          {help.text}{' '}
          <button type="button" className="inv-link" disabled={busy} onClick={ask}>
            {busy ? t('inv.thinking') : t('inv.explainAi')}
          </button>
          {help.ai ? <Badge tone="accent">AI</Badge> : null}
        </p>
      ) : null}
    </div>
  );
}

const emptyPayload = (type) =>
  type === 'DATA'
    ? { name_ar: '', description_ar: '', classification: '', source_ref: null, attributes: [] }
    : type === 'EXPERIENCE'
      ? { journey_ref: null, stage_ref: null, gap_description: '', improvement_description: '', expected_impact: '', feasibility: '', priority: '', service_ref: null }
      : { name: '', description: '', application_category: '', technical_owner_id: null, criticality: '', lifecycle_status: '', provider_refs: [], consumer_refs: [] };

const blank = (v) => (v === '' || v === undefined ? null : v);

/** Add or edit one record. `item` is null for a new one. `others` are the other records of the request (for proposals in lists). */
export function ItemFormDialog({ request, template, enums, item, others, refs, errors = [], onClose, onSaved }) {
  const { t, locale, loc } = useI18n();
  const onError = useErrorToast();
  const [op, setOp] = useState(item?.operation ?? 'CREATE');
  const [target, setTarget] = useState(item?.targetObjectId ?? null);
  const [p, setP] = useState(() => ({ ...emptyPayload(request.templateType), ...(item?.payload ?? {}), attributes: item?.payload?.attributes ?? [] }));
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState(errors.filter((e) => !e.itemId || e.itemId === item?.id));
  const type = request.templateType;
  const def = (k) => template.fields.find((f) => f.key === k);
  const err = (k) => fieldErrors.find((e) => e.field === k)?.code;
  const set = (patch) => setP((cur) => ({ ...cur, ...patch }));
  const opts = (name) => enums[name] ?? [];
  const sel = (k, name, disabled) => (
    <select className="field" value={p[k] ?? ''} disabled={disabled} onChange={(e) => set({ [k]: e.target.value })}>
      <option value="">{t('inv.choose')}</option>
      {opts(name).map((o) => (
        <option key={o.code} value={o.code}>
          {locale === 'ar' ? o.ar : o.en}
        </option>
      ))}
    </select>
  );

  // a record updating an existing one starts from what the repository holds now
  const targetInfo = target ? refs?.[target] : null;
  useEffect(() => {
    if (op !== 'UPDATE' || !targetInfo || item?.payload?.name_ar || item?.payload?.name) return;
    if (type === 'DATA') set({ name_ar: targetInfo.nameAr || targetInfo.name, description_ar: targetInfo.description ?? '', classification: (targetInfo.attributes?.classification_level ?? '').toUpperCase() });
    if (type === 'APPLICATION')
      set({
        name: targetInfo.nameAr || targetInfo.name,
        description: targetInfo.description ?? '',
        application_category: (targetInfo.attributes?.app_category ?? '').toUpperCase(),
        criticality: (targetInfo.attributes?.criticality ?? '').toUpperCase(),
        lifecycle_status: (targetInfo.attributes?.app_status ?? '').toUpperCase(),
      });
  }, [op, target, targetInfo?.id]);

  const proposals = useMemo(
    () => (others ?? []).filter((o) => o.id !== item?.id && o.operation === 'CREATE' && o.payload?.name).map((o) => ({ value: `item:${o.id}`, label: o.payload.name })),
    [others, item?.id],
  );

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    const payload = { ...p };
    for (const k of Object.keys(payload)) if (typeof payload[k] === 'string') payload[k] = blank(payload[k]);
    if (type === 'DATA') payload.attributes = (p.attributes ?? []).filter((a) => a.attribute_name_ar || a.attribute_description || a.data_type || a.attribute_classification).map((a) => ({ ...a, data_type: blank(a.data_type), attribute_classification: blank(a.attribute_classification) }));
    try {
      const body = { operation: op, targetObjectId: op === 'CREATE' ? null : target, payload };
      if (item) await api(`/inventory/requests/${request.id}/items/${item.id}`, { method: 'PUT', body });
      else await api(`/inventory/requests/${request.id}/items`, { method: 'POST', body });
      onSaved();
    } catch (x) {
      if (x?.params?.errors) setFieldErrors(x.params.errors);
      onError(x);
      setSaving(false);
    }
  }

  const opSelector =
    type !== 'EXPERIENCE' ? (
      <div className="inv-ops" role="radiogroup" aria-label={t('inv.operation')}>
        {['CREATE', 'LINK', 'UPDATE'].map((o) => (
          <button key={o} type="button" role="radio" aria-checked={op === o} data-on={op === o ? '1' : undefined} onClick={() => { setOp(o); if (o === 'CREATE') setTarget(null); }}>
            <b>{t(`inv.op.${o}`)}</b>
            <small>{t(`inv.op.${o}.hint`)}</small>
          </button>
        ))}
      </div>
    ) : null;

  const targetPicker =
    type !== 'EXPERIENCE' && op !== 'CREATE' ? (
      <div className="inv-field">
        <div className="inv-field-head">
          <label>{t(type === 'DATA' ? 'inv.pickEntity' : 'inv.pickApplication')}</label>
          <Badge tone="danger">{t('inv.cls.M')}</Badge>
        </div>
        <RefSelect kind={type === 'DATA' ? 'data_entity' : 'application'} value={target} onChange={(v) => setTarget(v)} invalid={!target && fieldErrors.length > 0} />
        {targetInfo && op === 'UPDATE' ? <p className="inv-hint">{t('inv.updateHint', { name: loc(targetInfo.name, targetInfo.nameAr) })}</p> : null}
      </div>
    ) : null;

  const locked = op === 'LINK';
  const label = (k) => locale === 'ar' ? def(k).label.ar : def(k).label.en;

  return (
    <Dialog
      title={item ? t('inv.editRecord') : t('inv.addRecord')}
      onClose={onClose}
      wide
      actions={
        <>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <button type="submit" form="inv-item-form" className="bunyan-btn" data-variant="primary" disabled={saving || (op !== 'CREATE' && !target)}>
            {t('inv.saveDraft')}
          </button>
        </>
      }
    >
      <form id="inv-item-form" className="inv-form" onSubmit={save} noValidate>
        <p className="inv-hint">{t('inv.draftNote')}</p>
        {opSelector}
        {targetPicker}

        {type === 'DATA' ? (
          <>
            <FieldRow def={def('name_ar')} locale={locale} templateType={type} error={err('name_ar')}>
              <input className="field" value={p.name_ar ?? ''} maxLength={200} disabled={op !== 'CREATE'} onChange={(e) => set({ name_ar: e.target.value })} placeholder={op === 'CREATE' ? t('inv.newNamePlaceholder') : ''} />
            </FieldRow>
            <FieldRow def={def('description_ar')} locale={locale} templateType={type} error={err('description_ar')} wide>
              <textarea className="field" rows={3} maxLength={2000} disabled={locked} value={p.description_ar ?? ''} onChange={(e) => set({ description_ar: e.target.value })} />
            </FieldRow>
            <FieldRow def={def('classification')} locale={locale} templateType={type} error={err('classification')}>
              {sel('classification', 'CLASSIFICATION', locked)}
            </FieldRow>
            <FieldRow def={def('source_ref')} locale={locale} templateType={type} error={err('source_ref')}>
              <RefSelect kind="data_source" value={p.source_ref} onChange={(v) => set({ source_ref: v })} invalid={!!err('source_ref')} />
            </FieldRow>
            <section className="inv-attrs">
              <header>
                <h4>{t('inv.attributes')}</h4>
                <Button size="sm" onClick={() => set({ attributes: [...p.attributes, { attribute_name_ar: '', attribute_description: '', data_type: '', attribute_classification: '' }] })}>
                  <Icon name="plus" /> {t('inv.addAttribute')}
                </Button>
              </header>
              {p.attributes.length === 0 ? <p className="inv-hint">{t('inv.attributesNone')}</p> : null}
              {p.attributes.map((a, i) => {
                const setA = (patch) => set({ attributes: p.attributes.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
                const ae = (k) => err(`attributes.${i}.${k}`);
                return (
                  <div key={i} className="inv-attr">
                    <div className="inv-attr-head">
                      <b>{t('inv.attributeN', { n: i + 1 })}</b>
                      <button type="button" className="inv-link" onClick={() => set({ attributes: p.attributes.filter((_, j) => j !== i) })}>
                        {t('common.delete')}
                      </button>
                    </div>
                    <FieldRow def={def('attribute_name_ar')} locale={locale} templateType={type} error={ae('attribute_name_ar')}>
                      <input className="field" value={a.attribute_name_ar ?? ''} maxLength={200} onChange={(e) => setA({ attribute_name_ar: e.target.value })} />
                    </FieldRow>
                    <FieldRow def={def('attribute_description')} locale={locale} templateType={type} error={ae('attribute_description')}>
                      <textarea className="field" rows={2} maxLength={1000} value={a.attribute_description ?? ''} onChange={(e) => setA({ attribute_description: e.target.value })} />
                    </FieldRow>
                    <FieldRow def={def('data_type')} locale={locale} templateType={type} error={fieldErrors.find((e) => e.field === 'data_type')?.code}>
                      <select className="field" value={a.data_type ?? ''} onChange={(e) => setA({ data_type: e.target.value })}>
                        <option value="">{t('inv.choose')}</option>
                        {opts('DATA_TYPE').map((o) => <option key={o.code} value={o.code}>{locale === 'ar' ? o.ar : o.en}</option>)}
                      </select>
                    </FieldRow>
                    <FieldRow def={def('attribute_classification')} locale={locale} templateType={type} error={fieldErrors.find((e) => e.field === 'attribute_classification')?.code}>
                      <select className="field" value={a.attribute_classification ?? ''} onChange={(e) => setA({ attribute_classification: e.target.value })}>
                        <option value="">{t('inv.choose')}</option>
                        {opts('CLASSIFICATION').map((o) => <option key={o.code} value={o.code}>{locale === 'ar' ? o.ar : o.en}</option>)}
                      </select>
                    </FieldRow>
                  </div>
                );
              })}
            </section>
          </>
        ) : null}

        {type === 'EXPERIENCE' ? (
          <>
            <FieldRow def={def('journey_ref')} locale={locale} templateType={type} error={err('journey_ref')}>
              <RefOrNew kind="journey" value={p.journey_ref} onChange={(v) => set({ journey_ref: v, ...(v?.id !== p.journey_ref?.id && p.stage_ref?.id ? { stage_ref: null } : {}) })} invalid={!!err('journey_ref')} />
            </FieldRow>
            <FieldRow def={def('stage_ref')} locale={locale} templateType={type} error={err('stage_ref')}>
              <RefOrNew kind="stage" value={p.stage_ref} onChange={(v) => set({ stage_ref: v })} parentId={p.journey_ref?.id} forceNew={!p.journey_ref?.id} invalid={!!err('stage_ref')} />
            </FieldRow>
            <FieldRow def={def('gap_description')} locale={locale} templateType={type} error={err('gap_description')} wide>
              <textarea className="field" rows={2} maxLength={1000} value={p.gap_description ?? ''} onChange={(e) => set({ gap_description: e.target.value })} />
            </FieldRow>
            <FieldRow def={def('improvement_description')} locale={locale} templateType={type} error={err('improvement_description')} wide>
              <textarea className="field" rows={2} maxLength={1000} value={p.improvement_description ?? ''} onChange={(e) => set({ improvement_description: e.target.value })} />
            </FieldRow>
            <FieldRow def={def('expected_impact')} locale={locale} templateType={type} error={err('expected_impact')}>
              {sel('expected_impact', 'IMPACT')}
            </FieldRow>
            <FieldRow def={def('feasibility')} locale={locale} templateType={type} error={err('feasibility')}>
              {sel('feasibility', 'FEASIBILITY')}
            </FieldRow>
            <FieldRow def={def('priority')} locale={locale} templateType={type} error={err('priority')}>
              {sel('priority', 'PRIORITY')}
            </FieldRow>
            <FieldRow def={def('service_ref')} locale={locale} templateType={type} error={err('service_ref')}>
              <RefSelect kind="service" value={p.service_ref} onChange={(v) => set({ service_ref: v })} invalid={!!err('service_ref')} disabled={!!p.journey_ref?.id} />
              {p.journey_ref?.id ? <p className="inv-hint">{t('inv.serviceReadOnly')}</p> : null}
            </FieldRow>
          </>
        ) : null}

        {type === 'APPLICATION' ? (
          <>
            <FieldRow def={def('name')} locale={locale} templateType={type} error={err('name')}>
              <input className="field" value={p.name ?? ''} maxLength={200} disabled={op !== 'CREATE'} onChange={(e) => set({ name: e.target.value })} placeholder={op === 'CREATE' ? t('inv.newNamePlaceholder') : ''} />
            </FieldRow>
            <FieldRow def={def('description')} locale={locale} templateType={type} error={err('description')} wide>
              <textarea className="field" rows={3} maxLength={2000} disabled={locked} value={p.description ?? ''} onChange={(e) => set({ description: e.target.value })} />
            </FieldRow>
            <FieldRow def={def('application_category')} locale={locale} templateType={type} error={err('application_category')}>
              {sel('application_category', 'APP_CATEGORY', locked)}
            </FieldRow>
            <FieldRow def={def('technical_owner_id')} locale={locale} templateType={type} error={err('technical_owner_id')}>
              <RefSelect kind="org_unit" value={p.technical_owner_id} onChange={(v) => set({ technical_owner_id: v })} disabled={locked} invalid={!!err('technical_owner_id')} />
            </FieldRow>
            <FieldRow def={def('criticality')} locale={locale} templateType={type} error={err('criticality')}>
              {sel('criticality', 'CRITICALITY', locked)}
            </FieldRow>
            <FieldRow def={def('lifecycle_status')} locale={locale} templateType={type} error={err('lifecycle_status')}>
              {sel('lifecycle_status', 'LIFECYCLE', locked)}
            </FieldRow>
            <FieldRow def={def('provider_refs')} locale={locale} templateType={type} error={err('provider_refs')} wide>
              <RefSelect kind="application" multi value={p.provider_refs} onChange={(v) => set({ provider_refs: v })} exclude={[target, ...(p.consumer_refs ?? []).filter(() => false)].filter(Boolean)} proposals={proposals} invalid={!!err('provider_refs')} />
            </FieldRow>
            <FieldRow def={def('consumer_refs')} locale={locale} templateType={type} error={err('consumer_refs')} wide>
              <RefSelect kind="application" multi value={p.consumer_refs} onChange={(v) => set({ consumer_refs: v })} exclude={[target].filter(Boolean)} proposals={proposals} invalid={!!err('consumer_refs')} />
            </FieldRow>
          </>
        ) : null}
      </form>
    </Dialog>
  );
}
