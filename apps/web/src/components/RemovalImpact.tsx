// @ts-nocheck
'use client';
import { Badge, Icon } from '@/components/ui';
import { useCatalog } from '@/lib/catalog';
import { useI18n } from '@/i18n';

/**
 * What deleting a request or a proposal would take from the repository, element by element: the ones nobody else depends on go with it;
 * the ones others depend on (a core system, for example) are shown in red with what depends on them and go only when the person ticks
 * that they understand; one an architecture decision depends on cannot be deleted.
 */
export function RemovalImpact({ objects, withObjects, setWith, force, setForce, extra }) {
  const { t, loc, fmtNumber } = useI18n();
  const { typeName } = useCatalog();
  const safe = objects.filter((o) => o.level === 'safe');
  const flip = (id) => setForce(force.includes(id) ? force.filter((x) => x !== id) : [...force, id]);
  if (!objects.length && !(extra ?? []).length) return <p className="inv-hint">{t('rm.nothingWritten')}</p>;
  return (
    <div className="rm">
      <label className="inv-check">
        <input type="checkbox" checked={withObjects} onChange={(e) => { setWith(e.target.checked); if (!e.target.checked) setForce([]); }} /> {t('rm.withObjects', { n: fmtNumber(objects.length) })}
      </label>
      <p className="inv-hint">{t('rm.rule')}</p>
      {extra?.length ? <ul className="rm-extra">{extra.map((x, i) => <li key={i}><Icon name="check" /> {x}</li>)}</ul> : null}
      <ul className="rm-list">
        {objects.map((o) => {
          const d = o.dependents;
          const name = loc(o.name, o.nameAr);
          if (o.level === 'safe')
            return (
              <li key={o.id} className="rm-safe">
                <b>{name}</b> <small>{typeName(o.typeKey)}</small>
                <Badge tone={withObjects ? 'danger' : undefined}>{withObjects ? t('rm.willDelete') : t('rm.canDelete')}</Badge>
              </li>
            );
          const blocked = o.level === 'blocked';
          return (
            <li key={o.id} className="rm-risk" data-blocked={blocked ? '1' : undefined} role="alert">
              <header>
                <Icon name="alert" />
                <b>{blocked ? t('rm.blockedTitle', { name }) : t('rm.riskTitle', { name })}</b>
                <small>{typeName(o.typeKey)}</small>
                {o.core ? <span className="rm-core">{t('rm.core')}</span> : null}
              </header>
              <ul>
                {d.decisions.length ? <li>{t('rm.decisions', { list: d.decisions.join('، ') })}</li> : null}
                {d.relationships ? <li>{t('rm.relationships', { n: fmtNumber(d.relationships), list: d.linked.map((x) => loc(x.name, x.nameAr)).join('، ') })}</li> : null}
                {d.diagrams.length ? <li>{t('rm.diagrams', { list: d.diagrams.join('، ') })}</li> : null}
                {d.requests.length ? <li>{t('rm.requests', { list: d.requests.join('، ') })}</li> : null}
                {d.edited ? <li>{t('rm.edited')}</li> : null}
              </ul>
              <p className="rm-consequence">{blocked ? t('rm.blockedHow') : t('rm.consequence')}</p>
              {!blocked ? (
                <label className="inv-check" data-off={withObjects ? undefined : '1'}>
                  <input type="checkbox" disabled={!withObjects} checked={force.includes(o.id)} onChange={() => flip(o.id)} /> {t('rm.understand')}
                </label>
              ) : null}
            </li>
          );
        })}
      </ul>
      {safe.length === 0 && objects.length > 0 ? <p className="inv-hint">{t('rm.noneSafe')}</p> : null}
    </div>
  );
}
