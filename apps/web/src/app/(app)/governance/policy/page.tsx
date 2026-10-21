'use client';

import { useEffect, useState } from 'react';
import { Badge, Button, ErrorBox, Field, Loading, PageHead, useErrorToast, useToast } from '@/components/ui';
import { LayerBadge } from '@/components/common';
import { api, useFetch } from '@/lib/api';
import { useMe } from '@/lib/me';
import { useI18n } from '@/i18n';

const LAYERS = ['motivation', 'strategy', 'business', 'application', 'technology', 'physical', 'implementation', 'other'];

export default function PolicyPage() {
  const { t, loc, fmtDateTime } = useI18n();
  const { can } = useMe();
  const { toast } = useToast();
  const onError = useErrorToast();
  const policy = useFetch<any>('/governance/policy');
  const [governed, setGoverned] = useState<string[]>([]);
  const [roles, setRoles] = useState<string[]>([]);
  const [self, setSelf] = useState(false);
  const [workflow, setWorkflow] = useState('standard_change');
  const [busy, setBusy] = useState(false);
  const editable = can('policy.manage');

  useEffect(() => {
    if (!policy.data) return;
    setGoverned(policy.data.governedTypes);
    setRoles(policy.data.approverRoles);
    setSelf(policy.data.allowSelfApproval);
    setWorkflow(policy.data.workflowKey);
  }, [policy.data]);

  if (policy.loading && !policy.data) return <Loading />;
  if (policy.error) return <ErrorBox error={policy.error} onRetry={policy.reload} />;
  const p = policy.data;
  if (!p) return null;
  const all = governed.includes('*');

  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/governance/policy', { method: 'PUT', body: { governedTypes: governed, approverRoles: roles, allowSelfApproval: self, workflowKey: workflow } });
      toast(t('policy.saved'));
      policy.reload();
    } catch (err) {
      onError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHead eyebrow={t('nav.sec.governance')} title={t('policy.title')} lede={t('policy.lede')} />
      {!editable ? (
        <div className="banner" data-tone="info" role="note">
          <p>{t('policy.readOnly')}</p>
        </div>
      ) : null}
      <form onSubmit={save} className="stack" noValidate>
        <section className="atlas-surface" data-pad="true" aria-labelledby="h-sod">
          <h2 id="h-sod" style={{ fontSize: 17 }}>
            {t('policy.sod')}
          </h2>
          <p className="small">{t('policy.sodHelp')}</p>
          <label className="check">
            <input type="checkbox" checked={!self} disabled={!editable} onChange={(e) => setSelf(!e.target.checked)} />
            {t('policy.noSelfApproval')}
          </label>
          <fieldset className="plain" style={{ marginTop: 12 }}>
            <legend>{t('policy.approverRoles')}</legend>
            <div className="row">
              {p.reviewerRoles.map((r: string) => (
                <label key={r} className="check">
                  <input type="checkbox" checked={roles.includes(r)} disabled={!editable} onChange={() => setRoles(toggle(roles, r))} />
                  {t(`role.${r}`)}
                </label>
              ))}
            </div>
          </fieldset>
          <Field label={t('policy.workflow')} hint={t('policy.workflowHelp')}>
            {(id) => (
              <select id={id} className="field" value={workflow} disabled={!editable} onChange={(e) => setWorkflow(e.target.value)}>
                {p.workflows
                  .filter((w: any) => w.enabled || w.key === workflow)
                  .map((w: any) => (
                    <option key={w.key} value={w.key}>
                      {loc(w.nameEn, w.nameAr)}
                    </option>
                  ))}
              </select>
            )}
          </Field>
        </section>

        <section className="atlas-surface" data-pad="true" aria-labelledby="h-gov">
          <h2 id="h-gov" style={{ fontSize: 17 }}>
            {t('policy.governedTypes')}
          </h2>
          <p className="small">{t('policy.governedHelp')}</p>
          <label className="check">
            <input type="checkbox" checked={all} disabled={!editable} onChange={(e) => setGoverned(e.target.checked ? ['*'] : [])} />
            {t('policy.allTypes')}
          </label>
          {!all
            ? LAYERS.map((layer) => {
                const types = p.objectTypes.filter((x: any) => x.layer === layer);
                if (!types.length) return null;
                return (
                  <fieldset key={layer} className="plain" style={{ marginTop: 12 }}>
                    <legend>
                      <LayerBadge layer={layer} />
                    </legend>
                    <div className="row">
                      {types.map((x: any) => (
                        <label key={x.key} className="check">
                          <input type="checkbox" checked={governed.includes(x.key)} disabled={!editable} onChange={() => setGoverned(toggle(governed, x.key))} />
                          {loc(x.nameEn, x.nameAr)}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                );
              })
            : null}
          <p className="small" style={{ marginTop: 12 }}>
            <Badge>{all ? t('policy.everything') : t('policy.count', { n: governed.length })}</Badge>
            {p.updatedAt ? <span> · {t('policy.updated', { date: fmtDateTime(p.updatedAt) })}</span> : null}
          </p>
        </section>
        {editable ? (
          <div className="row">
            <Button variant="primary" type="submit" disabled={busy || !roles.length}>
              {t('common.save')}
            </Button>
          </div>
        ) : null}
      </form>
    </>
  );
}
