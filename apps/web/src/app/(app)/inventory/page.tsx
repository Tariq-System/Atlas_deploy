// @ts-nocheck
'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Badge, Button, Dialog, Empty, ErrorBox, Field, Icon, Loading, PageHead, useErrorToast, useToast } from '@/components/ui';
import { api, useFetch } from '@/lib/api';
import { STATUS_TONE } from '@/components/InventoryForm';
import { useMe } from '@/lib/me';
import { useI18n } from '@/i18n';

const TEMPLATE_ICON = { DATA: 'database', EXPERIENCE: 'route', APPLICATION: 'layers' };

function NewRequestDialog({ templates, onClose, onCreated }) {
  const { t, loc, locale } = useI18n();
  const onError = useErrorToast();
  const depts = useFetch('/departments');
  const [type, setType] = useState('');
  const [dept, setDept] = useState('');
  const [recipient, setRecipient] = useState('');
  const [due, setDue] = useState('');
  const [review, setReview] = useState('');
  const [instructions, setInstructions] = useState('');
  const [recipients, setRecipients] = useState([]);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    setRecipient('');
    setRecipients([]);
    if (!dept) return;
    api(`/inventory/recipients?departmentId=${dept}`)
      .then((r) => {
        setRecipients(r);
        if (r.length === 1) setRecipient(r[0].id);
      })
      .catch(onError);
  }, [dept]);
  const min = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  async function save(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const r = await api('/inventory/requests', { method: 'POST', body: { templateType: type, departmentId: dept, recipientUserId: recipient, dueAt: due, reviewAt: review || undefined, instructions } });
      onCreated(r);
    } catch (x) {
      onError(x);
      setSaving(false);
    }
  }
  return (
    <Dialog
      title={t('inv.new')}
      onClose={onClose}
      wide
      actions={
        <>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <button type="submit" form="inv-new" className="bunyan-btn" data-variant="primary" disabled={saving || !type || !dept || !recipient || !due}>
            {t('inv.create')}
          </button>
        </>
      }
    >
      <form id="inv-new" className="stack" onSubmit={save}>
        <div className="inv-tpl-pick" role="radiogroup" aria-label={t('inv.template')}>
          {templates.map((tp) => (
            <button key={tp.type} type="button" role="radio" aria-checked={type === tp.type} data-on={type === tp.type ? '1' : undefined} onClick={() => setType(tp.type)}>
              <span className="inv-tpl-ico"><Icon name={TEMPLATE_ICON[tp.type]} /></span>
              <b>{loc(tp.name.en, tp.name.ar)}</b>
              <small>{loc(tp.description.en, tp.description.ar)}</small>
            </button>
          ))}
        </div>
        <Field label={t('inv.department')}>
          {(id) => (
            <select id={id} className="field" value={dept} onChange={(e) => setDept(e.target.value)}>
              <option value="">{t('inv.choose')}</option>
              {(depts.data?.rows ?? []).map((d) => (
                <option key={d.id} value={d.id}>
                  {loc(d.nameEn, d.nameAr)}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label={t('inv.recipient')} hint={t('inv.recipientHint')}>
          {(id) => (
            <select id={id} className="field" value={recipient} onChange={(e) => setRecipient(e.target.value)} disabled={!dept}>
              <option value="">{t('inv.choose')}</option>
              {recipients.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name.split(',')[0]}{u.isManager ? ` · ${t('inv.manager')}` : ` · ${t('inv.delegate')}`}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label={t('inv.dueAt')} hint={t('inv.dueHint')}>
          {(id) => <input id={id} type="date" className="field" min={min} value={due} onChange={(e) => setDue(e.target.value)} />}
        </Field>
        <Field label={t('inv.reviewAt')} hint={t('inv.reviewAtHint')}>
          {(id) => <input id={id} type="date" className="field" min={min} value={review} onChange={(e) => setReview(e.target.value)} />}
        </Field>
        <Field label={t('inv.instructions')} hint={t('inv.instructionsHint')}>
          {(id) => <textarea id={id} className="field" rows={3} maxLength={2000} value={instructions} onChange={(e) => setInstructions(e.target.value)} />}
        </Field>
      </form>
    </Dialog>
  );
}

export default function InventoryPage() {
  const { t, loc, fmtNumber, fmtDate } = useI18n();
  const { me } = useMe();
  const router = useRouter();
  const { toast } = useToast();
  const [status, setStatus] = useState('');
  const [template, setTemplate] = useState('');
  const [overdue, setOverdue] = useState(false);
  const [createdByMe, setCreatedByMe] = useState(false);
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);
  const lookups = useFetch('/inventory/lookups');
  const list = useFetch(`/inventory/requests?${new URLSearchParams({ ...(status && { status }), ...(template && { template }), ...(overdue && { overdue: '1' }), ...(createdByMe && { createdByMe: '1' }), ...(q && { q }) })}`);
  const manage = me.permissions.includes('inventory.manage');
  const templates = lookups.data?.templates ?? [];
  const tname = (type) => {
    const tp = templates.find((x) => x.type === type);
    return tp ? loc(tp.name.en, tp.name.ar) : type;
  };
  const rows = list.data?.rows ?? [];
  return (
    <>
      <PageHead
        eyebrow={t('nav.sec.architecture')}
        title={t('inv.title')}
        lede={t(manage ? 'inv.lede' : 'inv.ledeManager')}
        actions={
          manage ? (
            <Button variant="primary" onClick={() => setCreating(true)}>
              <Icon name="plus" /> {t('inv.new')}
            </Button>
          ) : null
        }
      />
      {creating && lookups.data ? (
        <NewRequestDialog
          templates={templates}
          onClose={() => setCreating(false)}
          onCreated={(r) => {
            setCreating(false);
            toast(r.openDuplicates?.length ? t('inv.createdWithOpen', { n: r.number, others: r.openDuplicates.map((x) => `#${x}`).join(', ') }) : t('inv.created', { n: r.number }));
            router.push(`/inventory/${r.id}`);
          }}
        />
      ) : null}
      {list.data ? (
        <div className="inv-stats">
          <div><b>{fmtNumber(list.data.total)}</b><span>{t('inv.requests')}</span></div>
          <div data-tone="info"><b>{fmtNumber(list.data.summary.open)}</b><span>{t('inv.openRequests')}</span></div>
          <div data-tone="warning"><b>{fmtNumber(list.data.summary.review)}</b><span>{t('inv.waitingReview')}</span></div>
        </div>
      ) : null}
      <div className="inv-filters">
        <input className="field" type="search" placeholder={t('inv.searchRequests')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('inv.searchRequests')} />
        <select className="field" value={template} onChange={(e) => setTemplate(e.target.value)} aria-label={t('inv.template')}>
          <option value="">{t('inv.allTemplates')}</option>
          {templates.map((tp) => <option key={tp.type} value={tp.type}>{loc(tp.name.en, tp.name.ar)}</option>)}
        </select>
        <select className="field" value={status} onChange={(e) => setStatus(e.target.value)} aria-label={t('inv.status')}>
          <option value="">{t('inv.allStatuses')}</option>
          {(lookups.data?.statuses ?? []).map((s) => <option key={s} value={s}>{t(`inv.status.${s}`)}</option>)}
        </select>
        <label className="inv-check"><input type="checkbox" checked={overdue} onChange={(e) => setOverdue(e.target.checked)} /> {t('inv.onlyOverdue')}</label>
        {manage ? <label className="inv-check"><input type="checkbox" checked={createdByMe} onChange={(e) => setCreatedByMe(e.target.checked)} /> {t('inv.createdByMe')}</label> : null}
      </div>
      <ErrorBox error={list.error} onRetry={list.reload} />
      {list.loading && !list.data ? <Loading /> : null}
      {list.data && rows.length === 0 ? <Empty>{t('inv.empty')}</Empty> : null}
      {rows.length > 0 ? (
        <div className="bunyan-surface table-scroll">
          <table className="data-table">
            <caption className="sr-only">{t('inv.title')}</caption>
            <thead>
              <tr>
                <th scope="col">{t('inv.number')}</th>
                <th scope="col">{t('inv.template')}</th>
                <th scope="col">{t('inv.department')}</th>
                <th scope="col">{t('inv.recipient')}</th>
                <th scope="col">{t('inv.dueAt')}</th>
                <th scope="col">{t('inv.reviewAt')}</th>
                <th scope="col">{t('inv.records')}</th>
                {manage ? <th scope="col">{t('inv.createdBy')}</th> : null}
                <th scope="col">{t('inv.waitingFor')}</th>
                <th scope="col">{t('inv.status')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td><Link href={`/inventory/${r.id}`}>{r.code}</Link></td>
                  <td>{tname(r.templateType)}</td>
                  <td>{loc(r.departmentNameEn, r.departmentNameAr)}</td>
                  <td>{r.recipientName.split(',')[0]}</td>
                  <td>{fmtDate(r.dueAt)} {r.overdue ? <Badge tone="danger">{t('inv.overdue')}</Badge> : null}</td>
                  <td>{r.reviewAt ? fmtDate(r.reviewAt) : <span className="muted">—</span>}</td>
                  <td>{fmtNumber(r.itemCount)}</td>
                  {manage ? <td>{r.createdByName.split(',')[0]}</td> : null}
                  <td>{r.waitingFor ? (r.waitingFor === 'recipient' ? r.recipientName.split(',')[0] : t(`inv.track.who.${r.waitingFor}`)) : <span className="muted">—</span>}</td>
                  <td><Badge tone={STATUS_TONE[r.status]}>{t(`inv.status.${r.status}`)}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </>
  );
}
