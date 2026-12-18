// @ts-nocheck
'use client';
import { Badge } from './ui';
import { useI18n } from '@/i18n';

/**
 * A short guide under the title of a section: what it is, how to fill it, what it does in the system and why it looks as it does,
 * with the state of the section (complete, something missing, optional).
 */
export function SectionHelp({ k, state, detail }) {
  const { t } = useI18n();
  return (
    <details className="shelp" data-state={state}>
      <summary>
        <span>{t('dec.help.title')}</span>
        <Badge tone={state === 'ok' ? 'success' : state === 'missing' ? 'danger' : undefined}>
          {t(`dec.help.s.${state}`)}
          {detail ? ` · ${detail}` : ''}
        </Badge>
      </summary>
      <dl>
        {['what', 'how', 'effect', 'why'].map((p) => (
          <div key={p}>
            <dt>{t(`dec.help.${p}`)}</dt>
            <dd>{t(`dec.help.${k}.${p}`)}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
