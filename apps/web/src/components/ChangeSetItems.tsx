'use client';

import { useEffect, useState } from 'react';
import { ApiError, api, useFetch } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { errorMessage, useI18n } from '@/i18n';
import { Button, Dialog, Field, Icon, useErrorToast, useToast } from './ui';
import { ObjectFormDialog, RepoObject } from './ObjectForm';

interface Pick {
  id: string;
  name: string;
  nameAr: string | null;
  typeKey: string;
}

/** Search box that returns one repository object. */
function ObjectPicker({ label, value, onChange, exclude }: { label: string; value: Pick | null; onChange: (o: Pick | null) => void; exclude?: string }) {
  const { t, loc } = useI18n();
  const { typeName } = useCatalog();
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<Pick[]>([]);
  useEffect(() => {
    if (!q.trim()) {
      setRows([]);
      return;
    }
    const h = setTimeout(() => {
      api<{ rows: Pick[] }>(`/repository/objects?q=${encodeURIComponent(q)}&limit=10`)
        .then((r) => setRows(r.rows.filter((x) => x.id !== exclude)))
        .catch(() => setRows([]));
    }, 250);
    return () => clearTimeout(h);
  }, [q, exclude]);
  if (value) {
    return (
      <div className="form-field">
        <span className="form-label">{label}</span>
        <p style={{ margin: 0 }}>
          <strong>{loc(value.name, value.nameAr)}</strong> · <span className="small">{typeName(value.typeKey)}</span>{' '}
          <button type="button" className="link-btn" onClick={() => onChange(null)}>
            {t('common.change')}
          </button>
        </p>
      </div>
    );
  }
  return (
    <div className="form-field">
      <Field label={label}>{(id) => <input id={id} className="field" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('repo.searchPlaceholder')} />}</Field>
      {rows.length ? (
        <ul className="palette-list" aria-label={label}>
          {rows.map((r) => (
            <li key={r.id}>
              <button type="button" onClick={() => onChange(r)}>
                <span>{loc(r.name, r.nameAr)}</span>
                <span className="small">{typeName(r.typeKey)}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

type Mode = null | 'create' | 'update' | 'delete' | 'relationship';

/** Buttons that add items to a draft change set. */
export function AddItemMenu({ changeSetId, items, onAdded }: { changeSetId: string; items: any[]; onAdded: () => void }) {
  const { t } = useI18n();
  const [mode, setMode] = useState<Mode>(null);
  const done = () => {
    setMode(null);
    onAdded();
  };
  return (
    <>
      <div className="row">
        <Button onClick={() => setMode('create')}>
          <Icon name="plus" /> {t('cs.addCreate')}
        </Button>
        <Button onClick={() => setMode('update')}>
          <Icon name="edit" /> {t('cs.addUpdate')}
        </Button>
        <Button onClick={() => setMode('delete')}>
          <Icon name="trash" /> {t('cs.addDelete')}
        </Button>
        <Button onClick={() => setMode('relationship')}>
          <Icon name="link" /> {t('cs.addRelationship')}
        </Button>
      </div>
      {mode === 'create' ? <ObjectFormDialog mode="create" fixedChangeSetId={changeSetId} onClose={() => setMode(null)} onDone={done} /> : null}
      {mode === 'update' ? <UpdateFlow changeSetId={changeSetId} onClose={() => setMode(null)} onDone={done} /> : null}
      {mode === 'delete' ? <DeleteItemDialog changeSetId={changeSetId} onClose={() => setMode(null)} onDone={done} /> : null}
      {mode === 'relationship' ? <RelationshipItemDialog changeSetId={changeSetId} items={items} onClose={() => setMode(null)} onDone={done} /> : null}
    </>
  );
}

function UpdateFlow({ changeSetId, onClose, onDone }: { changeSetId: string; onClose: () => void; onDone: () => void }) {
  const { t } = useI18n();
  const [picked, setPicked] = useState<Pick | null>(null);
  const full = useFetch<RepoObject>(picked ? `/repository/objects/${picked.id}` : null);
  if (!picked || !full.data) {
    return (
      <Dialog title={t('cs.addUpdate')} onClose={onClose}>
        <ObjectPicker label={t('repo.findObject')} value={picked} onChange={setPicked} />
      </Dialog>
    );
  }
  return <ObjectFormDialog mode="edit" object={full.data} fixedChangeSetId={changeSetId} onClose={onClose} onDone={onDone} />;
}

function DeleteItemDialog({ changeSetId, onClose, onDone }: { changeSetId: string; onClose: () => void; onDone: () => void }) {
  const { t } = useI18n();
  const { toast } = useToast();
  const onError = useErrorToast();
  const [picked, setPicked] = useState<Pick | null>(null);
  async function add() {
    try {
      await api(`/governance/change-sets/${changeSetId}/items`, { method: 'POST', body: { op: 'delete_object', targetId: picked!.id, payload: {} } });
      toast(t('cs.itemAdded'));
      onDone();
    } catch (e) {
      onError(e);
    }
  }
  return (
    <Dialog
      title={t('cs.addDelete')}
      onClose={onClose}
      actions={
        <Button variant="danger" disabled={!picked} onClick={add}>
          {t('common.add')}
        </Button>
      }
    >
      <ObjectPicker label={t('repo.findObject')} value={picked} onChange={setPicked} />
    </Dialog>
  );
}

/** A relationship item: each end is an existing object or a new object created earlier in the same change set. */
function RelationshipItemDialog({ changeSetId, items, onClose, onDone }: { changeSetId: string; items: any[]; onClose: () => void; onDone: () => void }) {
  const { t } = useI18n();
  const { toast } = useToast();
  const { typeName } = useCatalog();
  const rules = useFetch<{ relation: string; sourceType: string; targetType: string }[]>('/metamodel/relationship-types');
  const created = items.filter((i) => i.op === 'create_object');
  const [src, setSrc] = useState<Pick | null>(null);
  const [dst, setDst] = useState<Pick | null>(null);
  const [srcRef, setSrcRef] = useState('');
  const [dstRef, setDstRef] = useState('');
  const [relation, setRelation] = useState('');
  const [error, setError] = useState<string | null>(null);

  const typeOf = (obj: Pick | null, ref: string) => (ref ? created.find((c) => String(c.seq) === ref)?.payload.typeKey : obj?.typeKey);
  const sType = typeOf(src, srcRef);
  const dType = typeOf(dst, dstRef);
  const allowed = sType && dType ? (rules.data ?? []).filter((r) => r.sourceType === sType && r.targetType === dType).map((r) => r.relation) : null;

  async function add() {
    setError(null);
    try {
      const payload: Record<string, unknown> = { relation };
      if (srcRef) payload.sourceRef = Number(srcRef);
      else payload.sourceId = src!.id;
      if (dstRef) payload.targetRef = Number(dstRef);
      else payload.targetId = dst!.id;
      await api(`/governance/change-sets/${changeSetId}/items`, { method: 'POST', body: { op: 'create_relationship', payload } });
      toast(t('cs.itemAdded'));
      onDone();
    } catch (e) {
      const err = e as ApiError;
      setError(errorMessage(t, err.code, err.params));
    }
  }

  const end = (label: string, obj: Pick | null, setObj: (o: Pick | null) => void, ref: string, setRef: (v: string) => void, exclude?: string) => (
    <fieldset className="plain">
      <legend>{label}</legend>
      {created.length ? (
        <Field label={t('cs.endKind')}>
          {(id) => (
            <select
              id={id}
              className="field"
              value={ref}
              onChange={(e) => {
                setRef(e.target.value);
                setObj(null);
              }}
            >
              <option value="">{t('cs.existingObject')}</option>
              {created.map((c) => (
                <option key={c.id} value={String(c.seq)}>
                  {t('cs.newInThisSet', { n: c.seq, name: c.payload.name })}
                </option>
              ))}
            </select>
          )}
        </Field>
      ) : null}
      {!ref ? <ObjectPicker label={t('repo.findObject')} value={obj} onChange={setObj} exclude={exclude} /> : <span className="small">{typeName(typeOf(null, ref) ?? '')}</span>}
    </fieldset>
  );

  return (
    <Dialog
      title={t('cs.addRelationship')}
      onClose={onClose}
      actions={
        <Button variant="primary" disabled={!relation || (!src && !srcRef) || (!dst && !dstRef)} onClick={add}>
          {t('common.add')}
        </Button>
      }
    >
      <div className="stack">
        {end(t('mm.source'), src, setSrc, srcRef, setSrcRef)}
        {end(t('mm.target'), dst, setDst, dstRef, setDstRef, src?.id)}
        {allowed ? (
          allowed.length ? (
            <Field label={t('repo.relation')}>
              {(id) => (
                <select id={id} className="field" value={relation} onChange={(e) => setRelation(e.target.value)}>
                  <option value="">—</option>
                  {allowed.map((r) => (
                    <option key={r} value={r}>
                      {t(`rel.${r}`)}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          ) : (
            <div className="banner" data-tone="warning" role="alert">
              <p>{t('repo.noRelationAllowed')}</p>
            </div>
          )
        ) : null}
        {error ? (
          <div className="banner" data-tone="danger" role="alert">
            <p>{error}</p>
          </div>
        ) : null}
      </div>
    </Dialog>
  );
}
