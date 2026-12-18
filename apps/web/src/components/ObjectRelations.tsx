// @ts-nocheck
'use client';
import { useEffect, useState } from 'react';
import { api, useFetch } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { useI18n } from '@/i18n';
import { Button, Field } from './ui';

/**
 * The relationships of a new element, chosen while it is created. Each row is another element and a relationship the metamodel allows
 * between the two types, in one direction or the other. The form creates them with the element (in the same change set when it is reviewed).
 */
export function ObjectRelations({ typeKey, rels, setRels }) {
  const { t, loc } = useI18n();
  const { typeName } = useCatalog();
  const rules = useFetch(`/metamodel/relationship-types?type=${encodeURIComponent(typeKey)}`);
  const [q, setQ] = useState('');
  const [found, setFound] = useState([]);

  // a search by name, 250 ms after typing stops
  useEffect(() => {
    if (!q.trim()) {
      setFound([]);
      return;
    }
    const h = setTimeout(() => {
      api(`/repository/objects?q=${encodeURIComponent(q)}&limit=8`)
        .then((r) => setFound(r.rows))
        .catch(() => setFound([]));
    }, 250);
    return () => clearTimeout(h);
  }, [q]);

  // the relationships allowed between this type and the type of another element, in each direction
  function options(other) {
    const out = [];
    for (const r of rules.data ?? []) {
      if (r.sourceType === typeKey && r.targetType === other.typeKey) out.push({ value: `${r.relation}|out`, relation: r.relation, dir: 'out' });
      if (r.sourceType === other.typeKey && r.targetType === typeKey) out.push({ value: `${r.relation}|in`, relation: r.relation, dir: 'in' });
    }
    return out;
  }

  function add(other) {
    const opts = options(other);
    const first = opts[0];
    setRels([...rels, { other, relation: first?.relation ?? '', dir: first?.dir ?? 'out' }]);
    setQ('');
    setFound([]);
  }

  return (
    <fieldset className="plain object-relations">
      <legend>{t('repo.relationships')}</legend>
      <p className="small muted">{t('repo.relationshipsHint', { type: typeName(typeKey) })}</p>
      {rels.length ? (
        <ul className="rel-rows">
          {rels.map((r, i) => {
            const opts = options(r.other);
            return (
              <li key={`${r.other.id}-${i}`}>
                <span className="rel-other">
                  <strong>{loc(r.other.name, r.other.nameAr)}</strong> <span className="small muted">{typeName(r.other.typeKey)}</span>
                </span>
                {opts.length ? (
                  <select
                    className="field"
                    aria-label={t('repo.relationType')}
                    value={`${r.relation}|${r.dir}`}
                    onChange={(e) => {
                      const [relation, dir] = e.target.value.split('|');
                      setRels(rels.map((x, j) => (j === i ? { ...x, relation, dir } : x)));
                    }}
                  >
                    {opts.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.dir === 'out' ? t('repo.relOut', { relation: t(`rel.${o.relation}`) }) : t('repo.relIn', { relation: t(`rel.${o.relation}`) })}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="small" role="alert">
                    {t('repo.relNone')}
                  </span>
                )}
                <Button size="sm" onClick={() => setRels(rels.filter((_, j) => j !== i))} aria-label={t('repo.relRemove', { name: loc(r.other.name, r.other.nameAr) })}>
                  {t('common.delete')}
                </Button>
              </li>
            );
          })}
        </ul>
      ) : null}
      <Field label={t('repo.relAdd')}>
        {(id) => <input id={id} className="field" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('repo.searchPlaceholder')} />}
      </Field>
      {found.length ? (
        <ul className="palette-list">
          {found
            .filter((o) => !rels.some((r) => r.other.id === o.id))
            .map((o) => (
              <li key={o.id}>
                <button type="button" onClick={() => add(o)}>
                  <span>{loc(o.name, o.nameAr)}</span>
                  <span className="small">{typeName(o.typeKey)}</span>
                </button>
              </li>
            ))}
        </ul>
      ) : null}
    </fieldset>
  );
}
