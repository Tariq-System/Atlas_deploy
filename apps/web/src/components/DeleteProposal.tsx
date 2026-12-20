// @ts-nocheck
'use client';
import { useState } from 'react';
import { Button, Dialog, Loading, useErrorToast } from '@/components/ui';
import { RemovalImpact } from '@/components/RemovalImpact';
import { api, useFetch } from '@/lib/api';
import { useI18n } from '@/i18n';

/**
 * Deleting a Smart create proposal from the list. The proposal goes, so that the same name can be used again, and its change set when
 * nobody applied it. For an applied proposal the person may also take back what it wrote in the repository: the elements nobody else
 * depends on go with it; the ones others depend on are shown in red and go only when ticked; its diagram and unused decision drafts go too.
 */
export function DeleteProposalDialog({ proposal, onClose, onDone }) {
  const { t, fmtNumber } = useI18n();
  const onError = useErrorToast();
  const [busy, setBusy] = useState(false);
  const [withObjects, setWith] = useState(false);
  const [force, setForce] = useState([]);
  const applied = proposal.status === 'applied';
  const impact = useFetch(applied ? `/smart-create/proposals/${proposal.id}/deletion-impact` : null);
  const go = async () => {
    setBusy(true);
    try {
      await api(`/smart-create/proposals/${proposal.id}${withObjects ? `?withObjects=1${force.length ? `&force=${force.join(',')}` : ''}` : ''}`, { method: 'DELETE' });
      onDone();
    } catch (e) {
      onError(e);
      setBusy(false);
    }
  };
  const d = impact.data;
  const extra = d ? [d.diagram ? t('rm.alsoDiagram', { name: d.diagram.name }) : null, ...d.decisions.filter((x) => x.removable).map((x) => t('rm.alsoDecision', { code: x.code }))].filter(Boolean) : [];
  return (
    <Dialog
      title={t('sc.delete.title', { n: fmtNumber(proposal.number), title: proposal.title })}
      onClose={onClose}
      actions={
        <Button variant="danger" disabled={busy || (applied && !d)} onClick={go}>
          {t('sc.delete.confirm')}
        </Button>
      }
    >
      <p>{applied ? t('sc.delete.body.applied') : t('sc.delete.body.draft')}</p>
      {applied && proposal.changeSetNumber ? <p className="small">{t('sc.delete.keepsChangeSet', { n: fmtNumber(proposal.changeSetNumber) })}</p> : null}
      {applied ? (d ? <RemovalImpact objects={d.objects} withObjects={withObjects} setWith={setWith} force={force} setForce={setForce} extra={withObjects ? extra : []} /> : <Loading />) : null}
    </Dialog>
  );
}
