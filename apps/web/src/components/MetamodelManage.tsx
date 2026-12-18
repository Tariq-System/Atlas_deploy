// @ts-nocheck
'use client';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { useI18n } from '@/i18n';
import { Button, Dialog, Field, useErrorToast, useToast } from './ui';

const LAYERS = ['motivation', 'strategy', 'business', 'application', 'data', 'technology', 'physical', 'implementation', 'other'];
const ATTR_KINDS = ['text', 'longtext', 'number', 'date', 'boolean', 'enum'];

/** One submit button that lives in the dialog footer and sends the form beside it. */
function SubmitButton({ form, disabled, children }) {
  return (
    <button type="submit" form={form} className="bunyan-btn" data-variant="primary" disabled={disabled}>
      {children}
    </button>
  );
}

function NameFields({ nameEn, setNameEn, nameAr, setNameAr }) {
  const { t } = useI18n();
  return (
    <>
      <Field label={t('mm.nameEn')}>
        {(id) => <input id={id} className="field" dir="ltr" value={nameEn} maxLength={100} onChange={(e) => setNameEn(e.target.value)} />}
      </Field>
      <Field label={t('mm.nameAr')}>
        {(id) => <input id={id} className="field" dir="rtl" value={nameAr} maxLength={100} onChange={(e) => setNameAr(e.target.value)} />}
      </Field>
    </>
  );
}

/** Rename an object type; a custom type can also move to another layer. */
export function EditTypeDialog({ type, onClose, onDone }) {
  const { t } = useI18n();
  const { toast } = useToast();
  const onError = useErrorToast();
  const [nameEn, setNameEn] = useState(type.nameEn);
  const [nameAr, setNameAr] = useState(type.nameAr);
  const [layer, setLayer] = useState(type.layer);
  async function submit(e) {
    e.preventDefault();
    try {
      await api(`/metamodel/object-types/${encodeURIComponent(type.key)}`, { method: 'PUT', body: { nameEn, nameAr, layer } });
      toast(t('mm.saved'));
      onDone();
    } catch (err) {
      onError(err);
    }
  }
  return (
    <Dialog title={`${t('common.edit')} · ${type.key}`} onClose={onClose} actions={<SubmitButton form="edit-type-form" disabled={!nameEn || !nameAr}>{t('common.save')}</SubmitButton>}>
      <form id="edit-type-form" className="stack" onSubmit={submit} noValidate>
        <NameFields nameEn={nameEn} setNameEn={setNameEn} nameAr={nameAr} setNameAr={setNameAr} />
        <Field label={t('mm.layer')} hint={type.isStandard ? t('mm.layerLocked') : undefined}>
          {(id) => (
            <select id={id} className="field" value={layer} disabled={type.isStandard} onChange={(e) => setLayer(e.target.value)}>
              {LAYERS.map((l) => (
                <option key={l} value={l}>
                  {t(`layer.${l}`)}
                </option>
              ))}
            </select>
          )}
        </Field>
      </form>
    </Dialog>
  );
}

/** Change an attribute: its names, its kind (only while no element holds a value), its choices and whether it is required. */
export function EditAttributeDialog({ type, attr, onClose, onDone }) {
  const { t } = useI18n();
  const { toast } = useToast();
  const onError = useErrorToast();
  const [en, setEn] = useState(attr.en);
  const [ar, setAr] = useState(attr.ar);
  const [kind, setKind] = useState(attr.type);
  const [options, setOptions] = useState((attr.options ?? []).map((o) => o.value).join(', '));
  const [required, setRequired] = useState(!!attr.required);
  async function submit(e) {
    e.preventDefault();
    try {
      const body = { en, ar, type: kind, required };
      if (kind === 'enum') {
        const old = new Map((attr.options ?? []).map((o) => [o.value, o]));
        body.options = options
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .map((v) => old.get(v) ?? { value: v, en: v, ar: v });
      }
      await api(`/metamodel/object-types/${encodeURIComponent(type.key)}/attributes/${encodeURIComponent(attr.key)}`, { method: 'PUT', body });
      toast(t('mm.saved'));
      onDone();
    } catch (err) {
      onError(err);
    }
  }
  return (
    <Dialog title={`${t('common.edit')} · ${attr.key}`} onClose={onClose} actions={<SubmitButton form="edit-attr-form" disabled={!en || !ar}>{t('common.save')}</SubmitButton>}>
      <form id="edit-attr-form" className="stack" onSubmit={submit} noValidate>
        <NameFields nameEn={en} setNameEn={setEn} nameAr={ar} setNameAr={setAr} />
        <Field label={t('mm.attrType')} hint={t('mm.attrTypeHint')}>
          {(id) => (
            <select id={id} className="field" value={kind} onChange={(e) => setKind(e.target.value)}>
              {ATTR_KINDS.map((k) => (
                <option key={k} value={k}>
                  {t(`attrtype.${k}`)}
                </option>
              ))}
            </select>
          )}
        </Field>
        {kind === 'enum' ? (
          <Field label={t('mm.options')} hint={t('mm.optionsHint')}>
            {(id) => <input id={id} className="field" value={options} onChange={(e) => setOptions(e.target.value)} />}
          </Field>
        ) : null}
        <label className="check-row">
          <input type="checkbox" checked={required} onChange={(e) => setRequired(e.target.checked)} /> {t('mm.required')}
        </label>
      </form>
    </Dialog>
  );
}

/** Rename a relationship type (its source, relation and target are its identity and do not change). */
export function EditRelationshipTypeDialog({ row, onClose, onDone }) {
  const { t } = useI18n();
  const { toast } = useToast();
  const onError = useErrorToast();
  const [nameEn, setNameEn] = useState(row.nameEn);
  const [nameAr, setNameAr] = useState(row.nameAr);
  async function submit(e) {
    e.preventDefault();
    try {
      await api(`/metamodel/relationship-types/${encodeURIComponent(row.key)}`, { method: 'PUT', body: { nameEn, nameAr } });
      toast(t('mm.saved'));
      onDone();
    } catch (err) {
      onError(err);
    }
  }
  return (
    <Dialog title={t('common.edit')} onClose={onClose} actions={<SubmitButton form="edit-rel-form" disabled={!nameEn || !nameAr}>{t('common.save')}</SubmitButton>}>
      <form id="edit-rel-form" className="stack" onSubmit={submit} noValidate>
        <p className="small mono" dir="ltr">
          {row.key}
        </p>
        <NameFields nameEn={nameEn} setNameEn={setNameEn} nameAr={nameAr} setNameAr={setNameAr} />
      </form>
    </Dialog>
  );
}

/** Create or edit a viewpoint (kind "viewpoint") or a definition-model component (kind "component"). */
export function GroupDialog({ kind, item, onClose, onDone }) {
  const { t, loc } = useI18n();
  const { types } = useCatalog();
  const { toast } = useToast();
  const onError = useErrorToast();
  const editing = !!item;
  const base = kind === 'viewpoint' ? '/metamodel/viewpoints' : '/metamodel/definition-model';
  const [key, setKey] = useState(item?.key ?? '');
  const [nameEn, setNameEn] = useState(item?.nameEn ?? '');
  const [nameAr, setNameAr] = useState(item?.nameAr ?? '');
  const [domain, setDomain] = useState(item?.domain ?? 'application');
  const [origin, setOrigin] = useState(item?.origin ?? 'custom');
  const [picked, setPicked] = useState(new Set(item?.types ?? []));
  const domains = kind === 'viewpoint' ? [...LAYERS, 'cross'] : LAYERS;
  function toggle(k) {
    const next = new Set(picked);
    if (next.has(k)) next.delete(k);
    else next.add(k);
    setPicked(next);
  }
  async function submit(e) {
    e.preventDefault();
    try {
      const body = { key, nameEn, nameAr, domain, types: [...picked], ...(kind === 'viewpoint' ? { origin } : {}) };
      await api(editing ? `${base}/${encodeURIComponent(item.key)}` : base, { method: editing ? 'PUT' : 'POST', body });
      toast(t('mm.saved'));
      onDone();
    } catch (err) {
      onError(err);
    }
  }
  const title = editing ? `${t('common.edit')} · ${item.key}` : kind === 'viewpoint' ? t('mm.newViewpoint') : t('mm.newComponent');
  return (
    <Dialog title={title} onClose={onClose} wide actions={<SubmitButton form="group-form" disabled={!key || !nameEn || !nameAr || !picked.size}>{editing ? t('common.save') : t('common.create')}</SubmitButton>}>
      <form id="group-form" className="stack" onSubmit={submit} noValidate>
        {!editing ? (
          <Field label={t('mm.key')} hint={t('mm.keyHint')}>
            {(id) => <input id={id} className="field mono" dir="ltr" value={key} onChange={(e) => setKey(e.target.value)} />}
          </Field>
        ) : null}
        <NameFields nameEn={nameEn} setNameEn={setNameEn} nameAr={nameAr} setNameAr={setNameAr} />
        <Field label={t('mm.layer')}>
          {(id) => (
            <select id={id} className="field" value={domain} onChange={(e) => setDomain(e.target.value)}>
              {domains.map((l) => (
                <option key={l} value={l}>
                  {l === 'cross' ? t('layer.cross') : t(`layer.${l}`)}
                </option>
              ))}
            </select>
          )}
        </Field>
        {kind === 'viewpoint' ? (
          <Field label={t('mm.vpOrigin')}>
            {(id) => (
              <select id={id} className="field" value={origin} onChange={(e) => setOrigin(e.target.value)}>
                {['archimate', 'togaf', 'nora', 'custom'].map((o) => (
                  <option key={o} value={o}>
                    {t(`origin.${o}`)}
                  </option>
                ))}
              </select>
            )}
          </Field>
        ) : null}
        <fieldset className="stack">
          <legend className="form-label">{t('mm.groupTypes', { n: picked.size })}</legend>
          <div className="pick-grid">
            {types.map((x) => (
              <label key={x.key} className="check-row">
                <input type="checkbox" checked={picked.has(x.key)} onChange={() => toggle(x.key)} /> {loc(x.nameEn, x.nameAr)}
              </label>
            ))}
          </div>
        </fieldset>
      </form>
    </Dialog>
  );
}

/** Ask before a delete, then call the endpoint; the server states why a delete is refused. */
export function DeleteDialog({ title, body, path, onClose, onDone }) {
  const { t } = useI18n();
  const { toast } = useToast();
  const onError = useErrorToast();
  async function go() {
    try {
      await api(path, { method: 'DELETE' });
      toast(t('mm.deleted'));
      onDone();
    } catch (err) {
      onError(err);
      onClose();
    }
  }
  return (
    <Dialog
      title={title}
      onClose={onClose}
      actions={
        <Button variant="danger" onClick={go}>
          {t('common.delete')}
        </Button>
      }
    >
      <p>{body}</p>
      <p className="small muted">{t('mm.deleteNote')}</p>
    </Dialog>
  );
}
