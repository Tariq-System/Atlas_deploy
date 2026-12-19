// @ts-nocheck
'use client';
import { useState } from 'react';
import { Button, Dialog, useErrorToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useI18n } from '@/i18n';

/**
 * Deleting a Smart create proposal from the list. Only the proposal goes, so that the same name can be used again: the change set it
 * made (if any) and everything it created in the repository stay as they are. The dialog says so before the person confirms.
 */
export function DeleteProposalDialog({ proposal, onClose, onDone }) {
  const { t, fmtNumber } = useI18n();
  const onError = useErrorToast();
  const [busy, setBusy] = useState(false);
  const applied = proposal.status === 'applied';
  const go = async () => {
    setBusy(true);
    try {
      await api(`/smart-create/proposals/${proposal.id}`, { method: 'DELETE' });
      onDone();
    } catch (e) {
      onError(e);
      setBusy(false);
    }
  };
  return (
    <Dialog
      title={t('sc.delete.title', { n: fmtNumber(proposal.number), title: proposal.title })}
      onClose={onClose}
      actions={
        <Button variant="danger" disabled={busy} onClick={go}>
          {t('sc.delete.confirm')}
        </Button>
      }
    >
      <p>{applied ? t('sc.delete.body.applied') : t('sc.delete.body.draft')}</p>
      {proposal.changeSetNumber ? <p className="small">{t('sc.delete.keepsChangeSet', { n: fmtNumber(proposal.changeSetNumber) })}</p> : null}
    </Dialog>
  );
}
