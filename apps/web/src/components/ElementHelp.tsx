// @ts-nocheck
'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Badge, Button, Dialog, Loading, useToast } from '@/components/ui';
import { ApiError, api } from '@/lib/api';
import { useMe } from '@/lib/me';
import { errorMessage, useI18n } from '@/i18n';

/** Why the quality check flags this, and what to do about it. Shown at once, before the AI answers. */
const FIXABLE = ['isolated', 'noOwner', 'ownerNotLinked', 'noDescription', 'stale', 'namingRule'];

/**
 * Help for the problems of one element of the quality page: the plain steps for each problem (always), then, from the AI,
 * a summary, the steps in order, the elements it could be linked to and the fixes it proposes. Every proposed link was checked
 * against the metamodel by the server. Nothing is saved until the person ticks the fixes and approves them; they are then saved
 * through the usual repository writes, so a governed edit goes to a change set for approval like any other.
 */
export function ElementHelp({ element, flags, missing, attrName, onClose, onFixed }) {
  const { t, locale, loc } = useI18n();
  const { can } = useMe();
  const { toast } = useToast();
  const [state, setState] = useState({ loading: true, data: null, error: '' });
  const [picked, setPicked] = useState({});
  const [applying, setApplying] = useState(false);
  const [results, setResults] = useState(null);

  useEffect(() => {
    let alive = true;
    api('/assistant/element-help', { method: 'POST', body: { objectId: element.id, lang: locale } })
      .then((data) => alive && setState({ loading: false, data, error: '' }))
      .catch((e) => alive && setState({ loading: false, data: null, error: errorMessage(t, e instanceof ApiError ? e.code : undefined, e instanceof ApiError ? e.params : undefined) }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [element.id]);

  const name = loc(element.name, element.nameAr);
  const { loading, data, error } = state;
  const ai = data?.ai;
  const problems = flags.filter((f) => FIXABLE.includes(f));

  // every fix the person can approve: the edits of the element itself, then each proposed relationship
  const fix = data?.fix ?? {};
  const fixes = [];
  if (fix.name) fixes.push({ key: 'name', label: t('qh.fix.do.name'), detail: fix.name });
  if (fix.description) fixes.push({ key: 'description', label: t('qh.fix.do.description'), detail: fix.description });
  if (fix.owner) fixes.push({ key: 'owner', label: t('qh.fix.do.owner'), detail: loc(fix.owner.name, fix.owner.nameAr) });
  for (const l of flags.includes('isolated') ? ai?.links ?? [] : []) {
    const other = loc(l.target.name, l.target.nameAr);
    const [from, to] = l.direction === 'forward' ? [name, other] : [other, name];
    fixes.push({ key: `link:${l.target.id}:${l.direction}:${l.relation}`, label: t('qh.fix.do.link'), detail: `${from} «${t(`rel.${l.relation}`)}» ${to}`, link: l });
  }
  const isPicked = (k) => picked[k] !== false; // ticked unless the person unticks it
  const chosen = fixes.filter((f) => isPicked(f.key));
  const canFix = can('repo.write') && data?.element?.version !== undefined;

  async function apply() {
    if (!chosen.length) return;
    setApplying(true);
    const out = [];
    const el = data.element;
    // one edit of the element for its name, description and owner together
    const payload = {};
    if (chosen.some((f) => f.key === 'name')) payload.name = fix.name;
    if (chosen.some((f) => f.key === 'description')) payload.description = fix.description;
    if (chosen.some((f) => f.key === 'owner')) payload.attributes = { ...(el.attributes ?? {}), owner: fix.owner.value };
    if (Object.keys(payload).length) {
      try {
        const r = await api(`/repository/objects/${el.id}`, { method: 'PUT', body: { ...payload, baseVersion: el.version } });
        out.push({ key: 'edit', label: t('qh.fix.done.edit'), state: r?.routed ? 'routed' : 'ok', number: r?.number });
      } catch (e) {
        out.push({ key: 'edit', label: t('qh.fix.done.edit'), state: 'error', message: errorMessage(t, e?.code, e?.params) });
      }
    }
    for (const f of chosen.filter((x) => x.link)) {
      const l = f.link;
      const [sourceId, targetId] = l.direction === 'forward' ? [el.id, l.target.id] : [l.target.id, el.id];
      try {
        const r = await api('/repository/relationships', { method: 'POST', body: { relation: l.relation, sourceId, targetId } });
        out.push({ key: f.key, label: f.detail, state: r?.routed ? 'routed' : 'ok', number: r?.number });
      } catch (e) {
        out.push({ key: f.key, label: f.detail, state: 'error', message: errorMessage(t, e?.code, e?.params) });
      }
    }
    setResults(out);
    setApplying(false);
    const good = out.filter((x) => x.state !== 'error').length;
    if (good) {
      toast(t('qh.fix.toast', { n: good }));
      onFixed?.();
    }
  }

  return (
    <Dialog wide title={t('qh.title', { name })} onClose={onClose}>
      <div className="qh">
        <section aria-label={t('qh.problems')}>
          <h3>{t('qh.problems')}</h3>
          {problems.length === 0 && missing.length === 0 ? <p className="small">{t('qh.none')}</p> : null}
          <ul className="qh-list">
            {problems.map((f) => (
              <li key={f} data-flag={f}>
                <strong>{t(`quality.flag.${f}`)}</strong>
                <p className="small">{t(`qh.fix.${f}`)}</p>
              </li>
            ))}
            {missing.length ? (
              <li data-flag="missing">
                <strong>{t('qh.missing', { n: missing.length })}</strong>
                <p className="small">{t('qh.fix.missing', { list: missing.map((k) => attrName(element.typeKey, k)).join(locale === 'ar' ? '، ' : ', ') })}</p>
              </li>
            ) : null}
          </ul>
          <p className="small">
            <Link href={`/repository/${element.id}`} className="bunyan-btn" data-size="sm">
              {t('qh.open')}
            </Link>
          </p>
        </section>

        <section className="qh-ai" aria-label={t('qh.ai.title')} aria-live="polite">
          <h3>
            {t('qh.ai.title')} <Badge tone="info">{t('dec.ai.badge')}</Badge>
          </h3>
          {loading ? <Loading /> : null}
          {error ? <p role="alert" className="notice">{error}</p> : null}
          {!loading && data?.aiState === 'off' ? <p className="small">{t('qh.ai.off')}</p> : null}
          {!loading && data?.aiState === 'failed' ? <p className="small">{t('qh.ai.failed')}</p> : null}
          {ai ? (
            <>
              {ai.summary ? <p className="qh-summary">{ai.summary}</p> : null}
              {ai.steps.length ? (
                <>
                  <h4>{t('qh.ai.steps')}</h4>
                  <ol className="qh-steps">
                    {ai.steps.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ol>
                </>
              ) : null}
              {flags.includes('isolated') ? (
                <>
                  <h4>{t('qh.ai.links')}</h4>
                  {ai.links.length === 0 ? (
                    <p className="small">{t('qh.ai.noLinks')}</p>
                  ) : (
                    <ul className="qh-links">
                      {ai.links.map((l) => {
                        const other = loc(l.target.name, l.target.nameAr);
                        const [from, to] = l.direction === 'forward' ? [name, other] : [other, name];
                        return (
                          <li key={`${l.target.id}${l.direction}${l.relation}`}>
                            <strong>
                              {from} <Badge>{t(`rel.${l.relation}`)}</Badge> {to}
                            </strong>
                            {l.why ? <p className="small">{l.why}</p> : null}
                            <p className="small">
                              <Link href={`/repository/${l.target.id}`}>{t('qh.ai.openTarget', { name: other })}</Link>
                            </p>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </>
              ) : null}
              <p className="small qh-note">{t('qh.ai.note')}</p>
            </>
          ) : null}
        </section>

        {!loading && fixes.length ? (
          <section className="qh-fix" aria-label={t('qh.fix.title')}>
            <h3>{t('qh.fix.title')}</h3>
            <p className="small">{t('qh.fix.hint')}</p>
            <ul className="qh-fix-list">
              {fixes.map((f) => (
                <li key={f.key}>
                  <label>
                    <input type="checkbox" checked={isPicked(f.key)} disabled={applying || !!results} onChange={(e) => setPicked((p) => ({ ...p, [f.key]: e.target.checked }))} />
                    <span>
                      <strong>{f.label}</strong>
                      <span className="small qh-fix-detail">{f.detail}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            {results ? (
              <ul className="qh-fix-results" role="status">
                {results.map((r) => (
                  <li key={r.key} data-state={r.state}>
                    <strong>{r.label}</strong>: {r.state === 'ok' ? t('qh.fix.state.ok') : r.state === 'routed' ? t('repo.sentForApproval', { number: r.number ?? '' }) : r.message}
                  </li>
                ))}
              </ul>
            ) : canFix ? (
              <div className="row">
                <Button variant="primary" onClick={apply} disabled={applying || !chosen.length}>
                  {applying ? t('qh.fix.applying') : t('qh.fix.apply', { n: chosen.length })}
                </Button>
              </div>
            ) : (
              <p className="small">{t('qh.fix.noWrite')}</p>
            )}
          </section>
        ) : null}
      </div>
    </Dialog>
  );
}
