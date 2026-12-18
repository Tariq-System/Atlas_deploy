'use client';
import { useI18n } from '@/i18n';

/** States on every page of Smart Create that the output is a proposal written by a language model, not a decision and not saved data. */
export function ProposalNotice() {
  const { t } = useI18n();
  return (
    <div className="banner" data-tone="warning" role="note">
      <p>
        <strong>{t('sc.notice.title')}</strong> {t('sc.notice.body')}
      </p>
    </div>
  );
}
