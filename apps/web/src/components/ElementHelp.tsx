// @ts-nocheck
'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Badge, Dialog, Loading } from '@/components/ui';
import { ApiError, api } from '@/lib/api';
import { errorMessage, useI18n } from '@/i18n';

/** Why the quality check flags this, and what to do about it. Shown at once, before the model answers. */
const FIXABLE = ['isolated', 'noOwner', 'ownerNotLinked', 'noDescription', 'stale', 'namingRule'];

/**
 * Help for the problems of one element of the quality page: the plain steps for each problem (always), then, from the language model,
 * a summary, the steps in order and the elements it could be linked to. Every proposed link was checked against the metamodel by the server.
 * Nothing is saved: the person opens the element and does it.
 */
export function ElementHelp({ element, flags, missing, attrName, onClose }) {
  const { t, locale, loc } = useI18n();
  const [state, setState] = useState({ loading: true, data: null, error: '' });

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
              <p className="small qh-note">{t('qh.ai.note', { model: ai.model })}</p>
            </>
          ) : null}
        </section>
      </div>
    </Dialog>
  );
}
