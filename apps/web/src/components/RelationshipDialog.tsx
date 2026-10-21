'use client';

import { useEffect, useState } from 'react';
import { ApiError, api } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { errorMessage, useI18n } from '@/i18n';
import { Dialog, Field, useToast } from './ui';
import { WriteResult } from './ObjectForm';

interface Candidate {
  id: string;
  name: string;
  nameAr: string | null;
  typeKey: string;
}

/** Add a relationship from or to an object. The metamodel decides which relation kinds are allowed. */
export function RelationshipDialog({ objectId, onClose, onDone }: { objectId: string; onClose: () => void; onDone: (r: WriteResult) => void }) {
  const { t, loc } = useI18n();
  const { typeName } = useCatalog();
  const { toast } = useToast();
  const [direction, setDirection] = useState<'out' | 'in'>('out');
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Candidate[]>([]);
  const [other, setOther] = useState<Candidate | null>(null);
  const [allowed, setAllowed] = useState<{ relation: string; nameEn: string; nameAr: string }[] | null>(null);
  const [relation, setRelation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (q.trim().length < 1) {
      setResults([]);
      return;
    }
    const id = setTimeout(() => {
      api<{ rows: Candidate[] }>(`/repository/objects?q=${encodeURIComponent(q)}&limit=12`)
        .then((r) => setResults(r.rows.filter((x) => x.id !== objectId)))
        .catch(() => setResults([]));
    }, 250);
    return () => clearTimeout(id);
  }, [q, objectId]);

  useEffect(() => {
    setAllowed(null);
    setRelation('');
    if (!other) return;
    const body = direction === 'out' ? { sourceId: objectId, targetId: other.id } : { sourceId: other.id, targetId: objectId };
    api<{ relations: { relation: string; nameEn: string; nameAr: string }[] }>('/metamodel/allowed-relations', { method: 'POST', body })
      .then((r) => {
        setAllowed(r.relations);
        if (r.relations.length === 1) setRelation(r.relations[0].relation);
      })
      .catch(() => setAllowed([]));
  }, [other, direction, objectId]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!other || !relation) return;
    setBusy(true);
    setError(null);
    try {
      const body = direction === 'out' ? { relation, sourceId: objectId, targetId: other.id } : { relation, sourceId: other.id, targetId: objectId };
      const res = await api<WriteResult>('/repository/relationships', { method: 'POST', body });
      toast(res.routed ? t('repo.sentForApproval', { number: res.number ?? '' }) : t('repo.relationshipAdded'));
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
      title={t('repo.addRelationship')}
      onClose={onClose}
      actions={
        <button type="submit" form="rel-form" className="atlas-btn" data-variant="primary" disabled={busy || !other || !relation}>
          {t('common.create')}
        </button>
      }
    >
      <form id="rel-form" className="stack" onSubmit={submit} noValidate>
        <p className="small">{t('repo.relationshipHelp')}</p>
        <Field label={t('repo.direction')}>
          {(id) => (
            <select id={id} className="field" value={direction} onChange={(e) => setDirection(e.target.value as 'out' | 'in')}>
              <option value="out">{t('repo.dirOut')}</option>
              <option value="in">{t('repo.dirIn')}</option>
            </select>
          )}
        </Field>
        <Field label={t('repo.findObject')}>
          {(id) => <input id={id} className="field" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('repo.searchPlaceholder')} />}
        </Field>
        {other ? (
          <p>
            <strong>{loc(other.name, other.nameAr)}</strong> · <span className="small">{typeName(other.typeKey)}</span>{' '}
            <button type="button" className="link-btn" onClick={() => setOther(null)}>
              {t('common.change')}
            </button>
          </p>
        ) : results.length ? (
          <ul className="palette-list" aria-label={t('repo.findObject')}>
            {results.map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => setOther(r)}>
                  <span>{loc(r.name, r.nameAr)}</span>
                  <span className="small">{typeName(r.typeKey)}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {other && allowed ? (
          allowed.length === 0 ? (
            <div className="banner" data-tone="warning" role="alert">
              <p>{t('repo.noRelationAllowed')}</p>
            </div>
          ) : (
            <Field label={t('repo.relation')}>
              {(id) => (
                <select id={id} className="field" value={relation} onChange={(e) => setRelation(e.target.value)}>
                  <option value="">—</option>
                  {allowed.map((a) => (
                    <option key={a.relation} value={a.relation}>
                      {t(`rel.${a.relation}`)}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          )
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
