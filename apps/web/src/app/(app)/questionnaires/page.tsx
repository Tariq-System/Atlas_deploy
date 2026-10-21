'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Badge, Button, Dialog, Empty, ErrorBox, Field, Icon, Loading, PageHead, useErrorToast, useToast } from '@/components/ui';
import { Person } from '@/components/common';
import { api, useFetch } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { useMe } from '@/lib/me';
import { useI18n } from '@/i18n';

export default function QuestionnairesPage() {
  const { t, loc, fmtDate } = useI18n();
  const { can } = useMe();
  const { types, getType, attrLabel } = useCatalog();
  const router = useRouter();
  const { toast } = useToast();
  const onError = useErrorToast();
  const list = useFetch<any[]>('/questionnaires');
  const [creating, setCreating] = useState(false);
  const users = useFetch<any[]>(creating ? '/directory/users' : null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [typeKey, setTypeKey] = useState('application_component');
  const [keys, setKeys] = useState<string[]>([]);
  const [assignee, setAssignee] = useState('');
  const [onlyIncomplete, setOnlyIncomplete] = useState(true);
  const type = getType(typeKey);

  useEffect(() => setKeys([]), [typeKey]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    try {
      const r = await api<{ id: string }>('/questionnaires', { method: 'POST', body: { title, description, targetType: typeKey, attributeKeys: keys, assigneeId: assignee, onlyIncomplete } });
      toast(t('qn.created'));
      router.push(`/questionnaires/${r.id}`);
    } catch (err) {
      onError(err);
    }
  }

  return (
    <>
      <PageHead
        eyebrow={t('nav.sec.governance')}
        title={t('qn.title')}
        lede={t('qn.lede')}
        actions={
          can('questionnaire.manage') ? (
            <Button variant="primary" onClick={() => setCreating(true)}>
              <Icon name="plus" /> {t('qn.new')}
            </Button>
          ) : null
        }
      />
      <ErrorBox error={list.error} onRetry={list.reload} />
      <div className="atlas-surface">
        {list.loading && !list.data ? <Loading /> : null}
        {list.data && list.data.length === 0 ? <Empty>{t('qn.empty')}</Empty> : null}
        {list.data && list.data.length > 0 ? (
          <div className="table-scroll">
            <table className="data-table">
              <caption className="sr-only">{t('qn.title')}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('qn.name')}</th>
                  <th scope="col">{t('repo.type')}</th>
                  <th scope="col">{t('qn.progress')}</th>
                  <th scope="col">{t('cs.status')}</th>
                  <th scope="col">{t('qn.createdBy')}</th>
                  <th scope="col">{t('common.date')}</th>
                </tr>
              </thead>
              <tbody>
                {list.data.map((q) => (
                  <tr key={q.id}>
                    <td>
                      <Link href={`/questionnaires/${q.id}`}>{q.title}</Link>
                    </td>
                    <td>{getType(q.targetType) ? loc(getType(q.targetType)!.nameEn, getType(q.targetType)!.nameAr) : q.targetType}</td>
                    <td style={{ minWidth: 150 }}>
                      <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={q.total} aria-valuenow={q.answered} aria-label={t('qn.progress')}>
                        <span style={{ width: `${q.total ? (q.answered / q.total) * 100 : 0}%` }} />
                      </div>
                      <span className="small">
                        {q.answered} / {q.total}
                      </span>
                    </td>
                    <td>
                      <Badge tone={q.status === 'closed' ? 'success' : 'accent'}>{t(`qn.status.${q.status}`)}</Badge>
                    </td>
                    <td>
                      <Person name={q.createdByName} />
                    </td>
                    <td>{fmtDate(q.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>
      {creating ? (
        <Dialog
          title={t('qn.new')}
          wide
          onClose={() => setCreating(false)}
          actions={
            <button type="submit" form="qn-form" className="atlas-btn" data-variant="primary" disabled={!title.trim() || !keys.length || !assignee}>
              {t('common.create')}
            </button>
          }
        >
          <form id="qn-form" className="stack" onSubmit={create} noValidate>
            <p className="small">{t('qn.newHelp')}</p>
            <Field label={t('qn.name')}>{(id) => <input id={id} className="field" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} />}</Field>
            <Field label={t('repo.description')}>{(id) => <textarea id={id} className="field" value={description} onChange={(e) => setDescription(e.target.value)} />}</Field>
            <div className="form-grid">
              <Field label={t('repo.type')}>
                {(id) => (
                  <select id={id} className="field" value={typeKey} onChange={(e) => setTypeKey(e.target.value)}>
                    {types.map((x) => (
                      <option key={x.key} value={x.key}>
                        {loc(x.nameEn, x.nameAr)}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <Field label={t('qn.assignTo')}>
                {(id) => (
                  <select id={id} className="field" value={assignee} onChange={(e) => setAssignee(e.target.value)}>
                    <option value="">—</option>
                    {(users.data ?? [])
                      .filter((u) => ['administrator', 'architect', 'contributor'].includes(u.role))
                      .map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name.split(',')[0]} · {t(`role.${u.role}`)}
                        </option>
                      ))}
                  </select>
                )}
              </Field>
            </div>
            <fieldset className="plain">
              <legend>{t('qn.attributesToCheck')}</legend>
              <div className="row">
                {(type?.attributes ?? []).map((a) => (
                  <label key={a.key} className="check">
                    <input type="checkbox" checked={keys.includes(a.key)} onChange={() => setKeys(keys.includes(a.key) ? keys.filter((k) => k !== a.key) : [...keys, a.key])} />
                    {attrLabel(a)}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="check">
              <input type="checkbox" checked={onlyIncomplete} onChange={(e) => setOnlyIncomplete(e.target.checked)} />
              {t('qn.onlyIncomplete')}
            </label>
          </form>
        </Dialog>
      ) : null}
    </>
  );
}
