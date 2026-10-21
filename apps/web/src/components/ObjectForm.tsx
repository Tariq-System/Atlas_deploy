'use client';

import { useEffect, useMemo, useState } from 'react';
import { ApiError, api, useFetch } from '@/lib/api';
import { AttributeDef, useCatalog } from '@/lib/catalog';
import { errorMessage, useI18n } from '@/i18n';
import { Dialog, Field, useToast } from './ui';

export interface RepoObject {
  id: string;
  typeKey: string;
  name: string;
  nameAr: string | null;
  description: string | null;
  attributes: Record<string, any>;
  version: number;
}

export interface WriteResult {
  routed: boolean;
  id?: string;
  changeSetId?: string;
  number?: number;
  seq?: number;
}

/** Attribute input matching the attribute type. Values are kept in their real types (number, boolean, text). */
export function AttributeInput({ def, value, onChange, id }: { def: AttributeDef; value: any; onChange: (v: any) => void; id: string }) {
  const { t } = useI18n();
  const { optionLabel } = useCatalog();
  switch (def.type) {
    case 'longtext':
      return <textarea id={id} className="field" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;
    case 'number':
      return <input id={id} className="field" type="number" value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))} />;
    case 'date':
      return <input id={id} className="field" type="date" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;
    case 'boolean':
      return (
        <select id={id} className="field" value={value === true ? 'true' : value === false ? 'false' : ''} onChange={(e) => onChange(e.target.value === '' ? '' : e.target.value === 'true')}>
          <option value="">—</option>
          <option value="true">{t('common.yes')}</option>
          <option value="false">{t('common.no')}</option>
        </select>
      );
    case 'enum':
      return (
        <select id={id} className="field" value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
          <option value="">—</option>
          {def.options?.map((o) => (
            <option key={o.value} value={o.value}>
              {optionLabel(def, o.value)}
            </option>
          ))}
        </select>
      );
    default:
      return <input id={id} className="field" value={value ?? ''} maxLength={500} onChange={(e) => onChange(e.target.value)} />;
  }
}

export function formatAttribute(def: AttributeDef, value: any, t: (k: string) => string, optionLabel: (a: AttributeDef, v: unknown) => string, fmtNumber: (n: number) => string): string {
  if (value === undefined || value === null || value === '') return '—';
  if (def.type === 'boolean') return value ? t('common.yes') : t('common.no');
  if (def.type === 'enum') return optionLabel(def, value);
  if (def.type === 'number') return fmtNumber(Number(value));
  return String(value);
}

interface Props {
  mode: 'create' | 'edit';
  object?: RepoObject;
  typeKey?: string;
  /** When set, the edit is added to this draft change set instead of being routed automatically. */
  fixedChangeSetId?: string;
  onClose: () => void;
  onDone: (r: WriteResult) => void;
}

export function ObjectFormDialog({ mode, object, typeKey: initialType, fixedChangeSetId, onClose, onDone }: Props) {
  const { t, loc } = useI18n();
  const { types, getType, attrLabel } = useCatalog();
  const { toast } = useToast();
  const [typeKey, setTypeKey] = useState(object?.typeKey ?? initialType ?? 'application_component');
  const [name, setName] = useState(object?.name ?? '');
  const [nameAr, setNameAr] = useState(object?.nameAr ?? '');
  const [description, setDescription] = useState(object?.description ?? '');
  const [attrs, setAttrs] = useState<Record<string, any>>(object?.attributes ?? {});
  const [changeSetId, setChangeSetId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const policy = useFetch<{ governedTypes: string[] }>('/governance/policy');
  const drafts = useFetch<{ rows: { id: string; number: number; title: string }[] }>(fixedChangeSetId ? null : '/governance/change-sets?mine=true&status=draft');
  const type = getType(typeKey);
  const governed = useMemo(() => !!policy.data && (policy.data.governedTypes.includes('*') || policy.data.governedTypes.includes(typeKey)), [policy.data, typeKey]);

  useEffect(() => {
    if (mode === 'create') setAttrs({});
  }, [typeKey, mode]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const cleaned: Record<string, any> = {};
      for (const d of type?.attributes ?? []) {
        const v = attrs[d.key];
        cleaned[d.key] = v === undefined ? '' : v;
      }
      const csId = fixedChangeSetId ?? changeSetId;
      const base = { name, nameAr, description, attributes: cleaned, ...(csId ? { changeSetId: csId } : {}) };
      const res =
        mode === 'create'
          ? await api<WriteResult>('/repository/objects', { method: 'POST', body: { typeKey, ...base } })
          : await api<WriteResult>(`/repository/objects/${object!.id}`, { method: 'PUT', body: { ...base, baseVersion: object!.version } });
      toast(res.seq ? t('cs.itemAdded') : res.routed ? t('repo.sentForApproval', { number: res.number ?? '' }) : mode === 'create' ? t('repo.created') : t('repo.saved'));
      onDone(res);
    } catch (err) {
      const e2 = err as ApiError;
      setError(errorMessage(t, e2.code, e2.params));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      title={mode === 'create' ? t('repo.newObject') : t('repo.editObject')}
      onClose={onClose}
      wide
      actions={
        <button type="submit" form="object-form" className="atlas-btn" data-variant="primary" disabled={busy || !name.trim()}>
          {mode === 'create' ? t('common.create') : t('common.save')}
        </button>
      }
    >
      <form id="object-form" onSubmit={submit} noValidate className="stack">
        {governed ? (
          <div className="banner" data-tone="info" role="note">
            <p>{t('repo.governedNotice')}</p>
          </div>
        ) : null}
        <div className="form-grid">
          {mode === 'create' ? (
            <Field label={t('repo.type')}>
              {(id) => (
                <select id={id} className="field" value={typeKey} onChange={(e) => setTypeKey(e.target.value)}>
                  {types.map((x) => (
                    <option key={x.key} value={x.key}>
                      {loc(x.nameEn, x.nameAr)}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          ) : null}
          <Field label={t('repo.name')}>{(id) => <input id={id} className="field" value={name} maxLength={200} onChange={(e) => setName(e.target.value)} required aria-required="true" />}</Field>
          <Field label={t('repo.nameAr')}>{(id) => <input id={id} className="field" dir="rtl" value={nameAr} maxLength={200} onChange={(e) => setNameAr(e.target.value)} />}</Field>
        </div>
        <Field label={t('repo.description')}>{(id) => <textarea id={id} className="field" value={description} onChange={(e) => setDescription(e.target.value)} />}</Field>
        {type?.attributes.length ? (
          <fieldset className="plain">
            <legend>{t('repo.attributes')}</legend>
            <div className="form-grid">
              {type.attributes.map((d) => (
                <Field key={d.key} label={attrLabel(d)}>
                  {(id) => <AttributeInput id={id} def={d} value={attrs[d.key]} onChange={(v) => setAttrs({ ...attrs, [d.key]: v })} />}
                </Field>
              ))}
            </div>
          </fieldset>
        ) : null}
        {drafts.data?.rows.length ? (
          <Field label={t('repo.addToChangeSet')} hint={t('repo.addToChangeSetHint')}>
            {(id) => (
              <select id={id} className="field" value={changeSetId} onChange={(e) => setChangeSetId(e.target.value)}>
                <option value="">{governed ? t('repo.autoChangeSet') : t('repo.directChange')}</option>
                {drafts.data!.rows.map((c) => (
                  <option key={c.id} value={c.id}>
                    #{c.number} · {c.title}
                  </option>
                ))}
              </select>
            )}
          </Field>
        ) : null}
        {error ? (
          <div className="banner" data-tone="danger" role="alert">
            <p>{error}</p>
          </div>
        ) : null}
      </form>
    </Dialog>
  );
}
