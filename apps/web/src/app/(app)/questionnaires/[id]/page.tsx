'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { Badge, Button, ErrorBox, Loading, Metric, PageHead, Field, useErrorToast, useToast } from '@/components/ui';
import { Person } from '@/components/common';
import { AttributeInput, formatAttribute } from '@/components/ObjectForm';
import { api, useFetch } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { useMe } from '@/lib/me';
import { useI18n } from '@/i18n';

export default function QuestionnairePage() {
  const { id } = useParams<{ id: string }>();
  const { t, loc, fmtNumber, fmtDateTime } = useI18n();
  const { me } = useMe();
  const { optionLabel, attrLabel } = useCatalog();
  const { toast } = useToast();
  const onError = useErrorToast();
  const qn = useFetch<any>(`/questionnaires/${id}`);
  const [values, setValues] = useState<Record<string, Record<string, any>>>({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ changes: number; changeSet: { id: string; status: string } | null } | null>(null);

  if (qn.loading && !qn.data) return <Loading />;
  if (qn.error) return <ErrorBox error={qn.error} onRetry={qn.reload} />;
  const d = qn.data;
  if (!d) return null;
  const defs = (d.type?.attributes ?? []).filter((a: any) => d.attributeKeys.includes(a.key));
  const mine = d.assignments.filter((a: any) => a.assigneeId === me.id && a.status === 'pending');

  const valueOf = (a: any, key: string) => (values[a.id]?.[key] !== undefined ? values[a.id][key] : a.currentValues?.[key]);
  const setValue = (a: any, key: string, v: any) => setValues({ ...values, [a.id]: { ...(values[a.id] ?? {}), [key]: v } });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const answers = mine.map((a: any) => ({
        assignmentId: a.id,
        values: Object.fromEntries(d.attributeKeys.map((k: string) => [k, valueOf(a, k) ?? ''])),
      }));
      const r = await api<{ changes: number; changeSet: { id: string; status: string } | null }>(`/questionnaires/${id}/respond`, { method: 'POST', body: { answers } });
      setResult(r);
      toast(t('qn.answered'));
      qn.reload();
    } catch (err) {
      onError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <nav aria-label={t('common.breadcrumb')} className="small">
        <Link href="/questionnaires">{t('qn.title')}</Link> / {d.title}
      </nav>
      <PageHead
        title={d.title}
        lede={d.description ?? undefined}
        actions={<Badge tone={d.status === 'closed' ? 'success' : 'accent'}>{t(`qn.status.${d.status}`)}</Badge>}
      />
      <div className="grid-3">
        <Metric
          label={t('qn.quality')}
          value={`${d.quality.percent}%`}
          tone={d.quality.percent === 100 ? 'success' : d.quality.percent >= 60 ? 'warning' : 'danger'}
          hint={t('qn.qualityHint', { filled: fmtNumber(d.quality.filled), total: fmtNumber(d.quality.total) })}
        />
        <Metric label={t('qn.progress')} value={`${d.assignments.filter((a: any) => a.status === 'answered').length} / ${d.assignments.length}`} hint={t('qn.progressHint')} />
        <Metric label={t('qn.mine')} value={fmtNumber(mine.length)} hint={t('qn.mineHint')} tone={mine.length ? 'warning' : undefined} />
      </div>
      <div className="banner" data-tone="info" role="note">
        <p>{t('qn.reviewNotice')}</p>
      </div>
      {result?.changeSet ? (
        <div className="banner" data-tone="success" role="status">
          <p>
            {t('qn.submittedSet', { n: result.changes })} <Link href={`/governance/change-sets/${result.changeSet.id}`}>{t('approvals.open')}</Link>
          </p>
        </div>
      ) : null}

      {mine.length ? (
        <form onSubmit={submit} className="stack section" noValidate>
          <h2 style={{ fontSize: 17 }}>{t('qn.yourAnswers')}</h2>
          {mine.map((a: any) => (
            <fieldset key={a.id} className="plain atlas-surface" style={{ padding: 16 }}>
              <legend>
                <Link href={`/repository/${a.objectId}`}>{loc(a.objectName, a.objectNameAr)}</Link>
              </legend>
              <div className="form-grid">
                {defs.map((def: any) => (
                  <Field key={def.key} label={attrLabel(def)} hint={a.currentValues?.[def.key] ? undefined : t('qn.missing')}>
                    {(fid) => <AttributeInput id={fid} def={def} value={valueOf(a, def.key)} onChange={(v) => setValue(a, def.key, v)} />}
                  </Field>
                ))}
              </div>
            </fieldset>
          ))}
          <div className="row">
            <Button variant="primary" type="submit" disabled={busy}>
              {t('qn.submit')}
            </Button>
          </div>
        </form>
      ) : null}

      <section className="section" aria-labelledby="h-all">
        <h2 id="h-all">{t('qn.allAssignments')}</h2>
        <div className="atlas-surface table-scroll">
          <table className="data-table">
            <caption className="sr-only">{t('qn.allAssignments')}</caption>
            <thead>
              <tr>
                <th scope="col">{t('repo.name')}</th>
                {defs.map((a: any) => (
                  <th key={a.key} scope="col">
                    {attrLabel(a)}
                  </th>
                ))}
                <th scope="col">{t('task.assignee')}</th>
                <th scope="col">{t('cs.status')}</th>
              </tr>
            </thead>
            <tbody>
              {d.assignments.map((a: any) => (
                <tr key={a.id}>
                  <td>
                    <Link href={`/repository/${a.objectId}`}>{loc(a.objectName, a.objectNameAr)}</Link>
                  </td>
                  {defs.map((def: any) => (
                    <td key={def.key}>{formatAttribute(def, a.currentValues?.[def.key], t, optionLabel, fmtNumber)}</td>
                  ))}
                  <td>
                    <Person name={a.assigneeName} />
                  </td>
                  <td>
                    {a.status === 'answered' ? (
                      <>
                        <Badge tone="success">{t('qn.statusAnswered')}</Badge>
                        {a.changeSetId ? (
                          <>
                            {' '}
                            <Link href={`/governance/change-sets/${a.changeSetId}`}>{t('approvals.open')}</Link>
                          </>
                        ) : null}
                        <div className="small">{fmtDateTime(a.answeredAt)}</div>
                      </>
                    ) : (
                      <Badge tone="warning">{t('qn.statusPending')}</Badge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
