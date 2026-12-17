'use client';
import { useId } from 'react';
import { useI18n } from '@/i18n';

const LAYERS = ['motivation', 'strategy', 'business', 'application', 'data', 'technology', 'physical', 'implementation', 'other'];

/** The "!" mark: the explanation (20 words at most) appears when the pointer rests on it or when it has keyboard focus. */
export function InfoTip({ text, label }: { text: string; label: string }) {
  const id = useId();
  return (
    <span className="info-tip">
      <button type="button" className="info-tip-btn" aria-label={label} aria-describedby={id}>
        !
      </button>
      <span role="tooltip" id={id} className="info-tip-pop">
        {text}
      </span>
    </span>
  );
}

/** One line per layer, each with its "!" explanation. */
export function LayerLegend() {
  const { t } = useI18n();
  return (
    <ul className="layer-legend" aria-label={t('mm.layer')}>
      {LAYERS.map((l) => (
        <li key={l} data-layer={l}>
          <span>{t(`layer.${l}`)}</span>
          <InfoTip text={t(`layer.hint.${l}`)} label={t(`layer.${l}`)} />
        </li>
      ))}
    </ul>
  );
}
