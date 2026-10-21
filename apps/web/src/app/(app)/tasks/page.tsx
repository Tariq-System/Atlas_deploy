'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Badge, Button, Dialog, Empty, ErrorBox, Field, Icon, Loading, PageHead, Tabs, useErrorToast, useToast } from '@/components/ui';
import { Person } from '@/components/common';
import { api, useFetch } from '@/lib/api';
import { useMe } from '@/lib/me';
import { useI18n } from '@/i18n';

export default function TasksPage() {
  const { t, fmtDate } = useI18n();
  const { me, can } = useMe();
  const { toast } = useToast();
  const onError = useErrorToast();
  const [status, setStatus] = useState('open');
  const [all, setAll] = useState(false);
  const [creating, setCreating] = useState(false);
  const list = useFetch<{ total: number; rows: any[] }>(`/tasks?status=${status}${all ? '&scope=all' : ''}`);
  const users = useFetch<any[]>(creating ? '/directory/users' : null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assignee, setAssignee] = useState('');
  const [due, setDue] = useState('');

  async function setState(id: string, next: 'open' | 'done' | 'cancelled') {
    try {
      await api(`/tasks/${id}`, { method: 'PATCH', body: { status: next } });
      toast(next === 'done' ? t('task.completed') : t('task.updated'));
      list.reload();
    } catch (e) {
      onError(e);
    }
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api('/tasks', { method: 'POST', body: { title, description, assigneeId: assignee || undefined, dueDate: due || undefined } });
      toast(t('task.created'));
      setCreating(false);
      setTitle('');
      setDescription('');
      setAssignee('');
      setDue('');
      list.reload();
    } catch (err) {
      onError(err);
    }
  }

  return (
    <>
      <PageHead
        eyebrow={t('nav.sec.governance')}
        title={t('task.title')}
        lede={t('task.lede')}
        actions={
          can('task.write') ? (
            <Button variant="primary" onClick={() => setCreating(true)}>
              <Icon name="plus" /> {t('task.new')}
            </Button>
          ) : null
        }
      />
      <Tabs
        label={t('task.title')}
        value={status}
        onChange={setStatus}
        tabs={[
          { key: 'open', label: t('task.open') },
          { key: 'done', label: t('task.done') },
        ]}
      />
      {can('task.assign') ? (
        <label className="check" style={{ marginBottom: 12 }}>
          <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} />
          {t('task.showAll')}
        </label>
      ) : null}
      <ErrorBox error={list.error} onRetry={list.reload} />
      <div className="atlas-surface">
        {list.loading && !list.data ? <Loading /> : null}
        {list.data && list.data.rows.length === 0 ? <Empty>{status === 'open' ? t('task.emptyOpen') : t('task.emptyDone')}</Empty> : null}
        {list.data && list.data.rows.length > 0 ? (
          <div className="table-scroll">
            <table className="data-table tasks-table">
              <caption className="sr-only">{t('task.title')}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('task.name')}</th>
                  <th scope="col">{t('task.assignee')}</th>
                  <th scope="col">{t('task.assignedBy')}</th>
                  <th scope="col">{t('task.due')}</th>
                  <th scope="col">
                    <span className="sr-only">{t('common.actions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.data.rows.map((task) => {
                  const overdue = task.status === 'open' && task.dueDate && new Date(task.dueDate) < new Date();
                  const canAct = task.assigneeId === me.id || task.createdBy === me.id || can('task.assign');
                  return (
                    <tr key={task.id}>
                      <td>
                        {task.relatedType === 'questionnaire' && task.relatedId ? <Link href={`/questionnaires/${task.relatedId}`}>{task.title}</Link> : task.title}
                        {task.description ? <div className="small">{task.description}</div> : null}
                      </td>
                      <td>
                        <Person name={task.assigneeName} />
                      </td>
                      <td>
                        <Person name={task.createdByName} />
                      </td>
                      <td>
                        {task.dueDate ? fmtDate(task.dueDate) : <span className="muted">—</span>} {overdue ? <Badge tone="danger">{t('task.overdue')}</Badge> : null}
                      </td>
                      <td>
                        {canAct ? (
                          task.status === 'open' ? (
                            <Button size="sm" onClick={() => setState(task.id, 'done')}>
                              <Icon name="check" /> {t('task.markDone')}
                            </Button>
                          ) : (
                            <Button size="sm" onClick={() => setState(task.id, 'open')}>
                              {t('task.reopen')}
                            </Button>
                          )
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>
      {creating ? (
        <Dialog
          title={t('task.new')}
          onClose={() => setCreating(false)}
          actions={
            <button type="submit" form="task-form" className="atlas-btn" data-variant="primary" disabled={!title.trim()}>
              {t('common.create')}
            </button>
          }
        >
          <form id="task-form" className="stack" onSubmit={create} noValidate>
            <Field label={t('task.name')}>{(id) => <input id={id} className="field" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} />}</Field>
            <Field label={t('repo.description')}>{(id) => <textarea id={id} className="field" value={description} onChange={(e) => setDescription(e.target.value)} />}</Field>
            {can('task.assign') ? (
              <Field label={t('task.assignee')}>
                {(id) => (
                  <select id={id} className="field" value={assignee} onChange={(e) => setAssignee(e.target.value)}>
                    <option value="">{t('task.me')}</option>
                    {(users.data ?? [])
                      .filter((u) => u.id !== me.id)
                      .map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name.split(',')[0]} · {t(`role.${u.role}`)}
                        </option>
                      ))}
                  </select>
                )}
              </Field>
            ) : null}
            <Field label={t('task.due')}>{(id) => <input id={id} className="field" type="date" value={due} onChange={(e) => setDue(e.target.value)} />}</Field>
          </form>
        </Dialog>
      ) : null}
    </>
  );
}
