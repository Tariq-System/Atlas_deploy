'use client';
import { useState } from 'react';
import { Button, Dialog, useErrorToast, useToast } from './ui';
import { api, useFetch } from '@/lib/api';
import { useI18n } from '@/i18n';

interface Props {
  departmentId: string;
  delegates: { id: string; name: string }[];
  canSet: boolean;
  managerId: string | null;
  onChanged: () => void;
}

/** People, besides the manager, who may file and follow the requests of the department. Only an administrator changes the list. */
export function DelegatesCard({ departmentId, delegates, canSet, managerId, onChanged }: Props) {
  const { t } = useI18n();
  const { toast } = useToast();
  const onError = useErrorToast();
  const [editing, setEditing] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const users = useFetch<{ id: string; name: string; username: string }[]>(editing ? '/directory/users' : null);

  if (!canSet && delegates.length === 0) return null;

  async function save() {
    setBusy(true);
    try {
      await api(`/departments/${departmentId}/delegates`, { method: 'PUT', body: { userIds: picked } });
      (toast as (m: string) => void)(t('dept.delegatesSaved'));
      setEditing(false);
      onChanged();
    } catch (e) {
      (onError as (e: unknown) => void)(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="section" aria-labelledby="h-delegates">
      <h2 id="h-delegates">{t('dept.delegates')}</h2>
      <p className="small muted">{t('dept.delegatesHint')}</p>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        {delegates.length ? delegates.map((x) => <span key={x.id} className="bunyan-badge" data-tone="accent">{x.name}</span>) : <span className="muted">{t('dept.delegatesNone')}</span>}
        {canSet ? (
          <Button
            size="sm"
            onClick={() => {
              setPicked(delegates.map((x) => x.id));
              setEditing(true);
            }}
          >
            {t('dept.delegatesEdit')}
          </Button>
        ) : null}
      </div>
      {editing ? (
        <Dialog
          title={t('dept.delegates')}
          onClose={() => setEditing(false)}
          actions={
            <Button variant="primary" onClick={save} disabled={busy}>
              {t('common.save')}
            </Button>
          }
        >
          <fieldset className="check-list">
            <legend className="small muted">{t('dept.delegatesHint')}</legend>
            {(users.data ?? [])
              .filter((u) => u.id !== managerId)
              .map((u) => (
                <label key={u.id} className="check-row">
                  <input type="checkbox" checked={picked.includes(u.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, u.id] : picked.filter((x) => x !== u.id))} />
                  <span>{u.name}</span>
                </label>
              ))}
          </fieldset>
        </Dialog>
      ) : null}
    </section>
  );
}
