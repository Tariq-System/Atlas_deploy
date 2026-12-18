// @ts-nocheck
'use client';
import { useState } from 'react';
import { TypeBadge } from './common';
import { Badge, Button, Icon, useErrorToast } from './ui';
import { api } from '@/lib/api';
import { useI18n } from '@/i18n';

const FIELD_LABEL = { title: 'dec.f.title', context: 'dec.s.context', decision: 'dec.s.decision', rationale: 'dec.s.rationale', consequences: 'dec.s.consequences', tradeoffs: 'dec.s.tradeoffs' };

/**
 * Suggestions from the language model for what the completeness check finds missing. Everything here is marked as coming from
 * the model, nothing is saved by it, and each suggestion is put into the form only when the author asks.
 */
export function DecisionAiPanel({ id, onApply }) {
  const { t, loc, fmtDate } = useI18n();
  const onError = useErrorToast();
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState(null);

  const ask = async () => {
    setBusy(true);
    try {
      setRes(await api(`/decisions/${id}/ai-assist`, { method: 'POST', body: {} }));
    } catch (e) {
      onError(e);
    } finally {
      setBusy(false);
    }
  };
  const fixes = (code) => (code ? <Badge tone="accent">{t('dec.ai.fixes', { rule: t(`dec.chk.r.${code}`) })}</Badge> : null);

  return (
    <section className="dai" aria-label={t('dec.ai.title')}>
      <div className="dai-head">
        <span className="dai-badge" aria-hidden="true">
          AI
        </span>
        <div>
          <h3>{t('dec.ai.title')}</h3>
          <p className="small">{t('dec.ai.lede')}</p>
        </div>
        <Button variant="primary" disabled={busy} onClick={ask}>
          {busy ? t('dec.ai.loading') : res ? t('dec.ai.again') : t('dec.ai.ask')}
        </Button>
      </div>
      <p className="small dai-privacy">{t('dec.ai.privacy')}</p>

      {res ? (
        <div className="dai-body" aria-live="polite">
          <p className="dai-by">
            <Badge tone="accent">{t('dec.ai.badge')}</Badge> {t('dec.ai.by', { model: res.model, time: fmtDate(res.generatedAt) })}
          </p>
          <p className="dai-warn" role="note">
            {t('dec.ai.disclaimer')}
          </p>
          {res.summary ? (
            <p>
              <strong>{t('dec.ai.summary')}:</strong> {res.summary}
            </p>
          ) : null}
          {!res.suggestions.length && !res.recommendations.length ? <p className="small">{t('dec.ai.nothing')}</p> : null}

          <ul className="dai-list">
            {res.suggestions.map((s, i) => (
              <li key={i}>
                <div className="dai-li-head">
                  <strong>
                    {s.kind === 'field' ? t(FIELD_LABEL[s.field]) : t(`dec.ai.k.${s.kind}`)}
                  </strong>{' '}
                  {fixes(s.fixes)}
                </div>
                {s.kind === 'field' ? <p className="dai-text">{s.text}</p> : null}
                {s.kind === 'characteristics' ? (
                  <p>
                    {s.values.map((c) => (
                      <Badge key={c}>{t(`dec.char.${c}`)}</Badge>
                    ))}
                  </p>
                ) : null}
                {s.kind === 'phase' ? <p>{t(`dec.phase.${s.value}`)}</p> : null}
                {s.kind === 'options' ? (
                  <ol className="dai-options">
                    {s.items.map((o, j) => (
                      <li key={j}>
                        <strong>{o.name}</strong>: {o.description} {o.consequences ? <span className="small">({o.consequences})</span> : null}
                      </li>
                    ))}
                  </ol>
                ) : null}
                {s.kind === 'elements' ? (
                  <>
                    <ul className="dai-els">
                      {s.items.map((e) => (
                        <li key={e.id}>
                          {loc(e.name, e.nameAr)} <TypeBadge type={e.typeKey} />
                        </li>
                      ))}
                    </ul>
                    <p className="small">{t('dec.ai.elHint')}</p>
                  </>
                ) : null}
                <Button size="sm" onClick={() => onApply(s)}>
                  <Icon name="plus" /> {t('dec.ai.apply')}
                </Button>
              </li>
            ))}
          </ul>

          {res.recommendations.length ? (
            <div className="dai-recs">
              <h4>{t('dec.ai.recs')}</h4>
              <ul>
                {res.recommendations.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
