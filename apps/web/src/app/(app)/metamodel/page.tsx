'use client';

import { Fragment, Suspense, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Badge, Button, Dialog, Empty, ErrorBox, Field, Icon, Loading, Metric, PageHead, Tabs, useErrorToast, useToast } from '@/components/ui';
import { LayerBadge, TypeBadge } from '@/components/common';
import { api, useFetch } from '@/lib/api';
import { AttributeDef, ObjectType, useCatalog } from '@/lib/catalog';
import { useMe } from '@/lib/me';
import { useI18n } from '@/i18n';

const LAYERS = ['motivation', 'strategy', 'business', 'application', 'technology', 'physical', 'implementation', 'other'];
const RELATIONS = ['composition', 'aggregation', 'assignment', 'realization', 'serving', 'access', 'influence', 'association', 'triggering', 'flow', 'specialization'];

function MetamodelInner() {
  const { t, fmtNumber } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const tab = params.get('tab') ?? 'types';
  const overview = useFetch<any>('/metamodel/overview');
  const setTab = (k: string) => router.replace(`${pathname}?tab=${k}`);

  return (
    <>
      <PageHead eyebrow={t('nav.sec.architecture')} title={t('mm.title')} lede={t('mm.lede')} />
      <div className="grid-3">
        <Metric label={t('mm.objectTypes')} value={fmtNumber(overview.data?.objectTypes ?? 0)} hint={t('mm.objectTypesHint')} tone="accent" />
        <Metric label={t('mm.relationshipTypes')} value={fmtNumber(overview.data?.relationshipTypes ?? 0)} hint={t('mm.relationshipTypesHint')} />
        <Metric label={t('mm.viewpoints')} value={fmtNumber(overview.data?.viewpoints ?? 0)} hint={t('mm.viewpointsHint')} />
        <Metric label={t('mm.components')} value={fmtNumber(overview.data?.definitionComponents ?? 0)} hint={t('mm.componentsHint')} />
      </div>
      <div className="banner" data-tone="info" role="note">
        <p>{t('mm.standards')}</p>
      </div>
      <Tabs
        label={t('mm.title')}
        value={tab}
        onChange={setTab}
        tabs={[
          { key: 'types', label: t('mm.tabTypes') },
          { key: 'relationships', label: t('mm.tabRelationships') },
          { key: 'viewpoints', label: t('mm.tabViewpoints') },
          { key: 'definition', label: t('mm.tabDefinition') },
          { key: 'templates', label: t('mm.tabTemplates') },
        ]}
      />
      {tab === 'types' ? <TypesTab onChanged={overview.reload} /> : null}
      {tab === 'relationships' ? <RelationshipsTab onChanged={overview.reload} /> : null}
      {tab === 'viewpoints' ? <ViewpointsTab /> : null}
      {tab === 'definition' ? <DefinitionTab /> : null}
      {tab === 'templates' ? <TemplatesTab onChanged={overview.reload} /> : null}
    </>
  );
}

export default function MetamodelPage() {
  return (
    <Suspense fallback={<Loading />}>
      <MetamodelInner />
    </Suspense>
  );
}

/* ----------------------------------------------------------- object types */
function TypesTab({ onChanged }: { onChanged: () => void }) {
  const { t, loc } = useI18n();
  const { can } = useMe();
  const { types, reload, attrLabel } = useCatalog();
  const [layer, setLayer] = useState('');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState<ObjectType | null>(null);
  const [creating, setCreating] = useState(false);
  const rows = types.filter((x) => (!layer || x.layer === layer) && (!q || `${x.nameEn} ${x.nameAr} ${x.key}`.toLowerCase().includes(q.toLowerCase())));

  return (
    <>
      <div className="filter-bar" role="search">
        <Field label={t('common.search')}>{(id) => <input id={id} className="field" type="search" value={q} onChange={(e) => setQ(e.target.value)} />}</Field>
        <Field label={t('mm.layer')}>
          {(id) => (
            <select id={id} className="field" value={layer} onChange={(e) => setLayer(e.target.value)}>
              <option value="">{t('common.all')}</option>
              {LAYERS.map((l) => (
                <option key={l} value={l}>
                  {t(`layer.${l}`)}
                </option>
              ))}
            </select>
          )}
        </Field>
        {can('metamodel.manage') ? (
          <Button variant="primary" onClick={() => setCreating(true)}>
            <Icon name="plus" /> {t('mm.newType')}
          </Button>
        ) : null}
      </div>
      <div className="atlas-surface table-scroll">
        <table className="data-table">
          <caption className="sr-only">{t('mm.tabTypes')}</caption>
          <thead>
            <tr>
              <th scope="col">{t('repo.name')}</th>
              <th scope="col">{t('mm.layer')}</th>
              <th scope="col">ArchiMate</th>
              <th scope="col" className="num">
                {t('mm.attributes')}
              </th>
              <th scope="col" className="num">
                {t('mm.objects')}
              </th>
              <th scope="col">{t('mm.origin')}</th>
              <th scope="col">
                <span className="sr-only">{t('common.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((x) => (
              <Fragment key={x.key}>
                <tr>
                  <td>
                    <button type="button" className="link-btn" aria-expanded={open === x.key} onClick={() => setOpen(open === x.key ? null : x.key)}>
                      {loc(x.nameEn, x.nameAr)}
                    </button>
                    <div className="small mono">{x.key}</div>
                  </td>
                  <td>
                    <LayerBadge layer={x.layer} />
                  </td>
                  <td>{x.archimate ?? <span className="muted">—</span>}</td>
                  <td className="num">{x.attributes.length}</td>
                  <td className="num">{x.objectCount}</td>
                  <td>{x.isStandard ? <Badge>{t('mm.standard')}</Badge> : <Badge tone="brand">{x.source === 'custom' ? t('mm.custom') : t('mm.extension')}</Badge>}</td>
                  <td>
                    {can('metamodel.manage') ? (
                      <Button size="sm" onClick={() => setAdding(x)}>
                        {t('mm.addAttribute')}
                      </Button>
                    ) : null}
                  </td>
                </tr>
                {open === x.key ? (
                  <tr>
                    <td colSpan={7}>
                      <div className="pill-list">
                        {x.attributes.map((a: AttributeDef) => (
                          <Badge key={a.key} title={a.key}>
                            {attrLabel(a)} · {t(`attrtype.${a.type}`)}
                          </Badge>
                        ))}
                      </div>
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            ))}
          </tbody>
        </table>
        {rows.length === 0 ? <Empty>{t('common.noResults')}</Empty> : null}
      </div>
      {adding ? (
        <AttributeDialog
          type={adding}
          onClose={() => setAdding(null)}
          onDone={() => {
            setAdding(null);
            reload();
            onChanged();
          }}
        />
      ) : null}
      {creating ? (
        <TypeDialog
          onClose={() => setCreating(false)}
          onDone={() => {
            setCreating(false);
            reload();
            onChanged();
          }}
        />
      ) : null}
    </>
  );
}

function TypeDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { t } = useI18n();
  const { toast } = useToast();
  const onError = useErrorToast();
  const [key, setKey] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [layer, setLayer] = useState('business');
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api('/metamodel/object-types', { method: 'POST', body: { key, nameEn, nameAr, layer } });
      toast(t('mm.typeCreated'));
      onDone();
    } catch (err) {
      onError(err);
    }
  }
  return (
    <Dialog
      title={t('mm.newType')}
      onClose={onClose}
      actions={
        <button type="submit" form="type-form" className="atlas-btn" data-variant="primary" disabled={!key || !nameEn || !nameAr}>
          {t('common.create')}
        </button>
      }
    >
      <form id="type-form" className="stack" onSubmit={submit} noValidate>
        <Field label={t('mm.key')} hint={t('mm.keyHint')}>
          {(id) => <input id={id} className="field mono" dir="ltr" value={key} onChange={(e) => setKey(e.target.value.toLowerCase())} pattern="[a-z][a-z0-9_]{1,48}" />}
        </Field>
        <Field label={t('mm.nameEn')}>{(id) => <input id={id} className="field" dir="ltr" value={nameEn} onChange={(e) => setNameEn(e.target.value)} />}</Field>
        <Field label={t('mm.nameAr')}>{(id) => <input id={id} className="field" dir="rtl" value={nameAr} onChange={(e) => setNameAr(e.target.value)} />}</Field>
        <Field label={t('mm.layer')}>
          {(id) => (
            <select id={id} className="field" value={layer} onChange={(e) => setLayer(e.target.value)}>
              {LAYERS.map((l) => (
                <option key={l} value={l}>
                  {t(`layer.${l}`)}
                </option>
              ))}
            </select>
          )}
        </Field>
      </form>
    </Dialog>
  );
}

function AttributeDialog({ type, onClose, onDone }: { type: ObjectType; onClose: () => void; onDone: () => void }) {
  const { t, loc } = useI18n();
  const { toast } = useToast();
  const onError = useErrorToast();
  const [key, setKey] = useState('');
  const [en, setEn] = useState('');
  const [ar, setAr] = useState('');
  const [kind, setKind] = useState('text');
  const [options, setOptions] = useState('');
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const opts = kind === 'enum' ? options.split(',').map((s) => s.trim()).filter(Boolean).map((s) => ({ value: s.toLowerCase().replace(/[^a-z0-9]+/g, '_'), en: s, ar: s })) : undefined;
      await api(`/metamodel/object-types/${type.key}/attributes`, { method: 'POST', body: { key, en, ar, type: kind, options: opts } });
      toast(t('mm.attributeAdded'));
      onDone();
    } catch (err) {
      onError(err);
    }
  }
  return (
    <Dialog
      title={`${t('mm.addAttribute')} · ${loc(type.nameEn, type.nameAr)}`}
      onClose={onClose}
      actions={
        <button type="submit" form="attr-form" className="atlas-btn" data-variant="primary" disabled={!key || !en || !ar}>
          {t('common.create')}
        </button>
      }
    >
      <form id="attr-form" className="stack" onSubmit={submit} noValidate>
        <Field label={t('mm.key')} hint={t('mm.keyHint')}>
          {(id) => <input id={id} className="field mono" dir="ltr" value={key} onChange={(e) => setKey(e.target.value.toLowerCase())} />}
        </Field>
        <Field label={t('mm.nameEn')}>{(id) => <input id={id} className="field" dir="ltr" value={en} onChange={(e) => setEn(e.target.value)} />}</Field>
        <Field label={t('mm.nameAr')}>{(id) => <input id={id} className="field" dir="rtl" value={ar} onChange={(e) => setAr(e.target.value)} />}</Field>
        <Field label={t('mm.attrType')}>
          {(id) => (
            <select id={id} className="field" value={kind} onChange={(e) => setKind(e.target.value)}>
              {['text', 'longtext', 'number', 'date', 'boolean', 'enum'].map((k) => (
                <option key={k} value={k}>
                  {t(`attrtype.${k}`)}
                </option>
              ))}
            </select>
          )}
        </Field>
        {kind === 'enum' ? <Field label={t('mm.options')} hint={t('mm.optionsHint')}>{(id) => <input id={id} className="field" value={options} onChange={(e) => setOptions(e.target.value)} />}</Field> : null}
      </form>
    </Dialog>
  );
}

/* ------------------------------------------------------ relationship types */
function RelationshipsTab({ onChanged }: { onChanged: () => void }) {
  const { t, loc } = useI18n();
  const { can } = useMe();
  const { types, typeName } = useCatalog();
  const [relation, setRelation] = useState('');
  const [type, setType] = useState('');
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);
  const path = `/metamodel/relationship-types?${new URLSearchParams({ ...(relation ? { relation } : {}), ...(type ? { type } : {}) })}`;
  const list = useFetch<any[]>(path);
  const rows = (list.data ?? []).filter((r) => !q || `${r.nameEn} ${r.nameAr}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <div className="filter-bar" role="search">
        <Field label={t('common.search')}>{(id) => <input id={id} className="field" type="search" value={q} onChange={(e) => setQ(e.target.value)} />}</Field>
        <Field label={t('mm.relation')}>
          {(id) => (
            <select id={id} className="field" value={relation} onChange={(e) => setRelation(e.target.value)}>
              <option value="">{t('common.all')}</option>
              {RELATIONS.map((r) => (
                <option key={r} value={r}>
                  {t(`rel.${r}`)}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label={t('mm.involvesType')}>
          {(id) => (
            <select id={id} className="field" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">{t('common.all')}</option>
              {types.map((x) => (
                <option key={x.key} value={x.key}>
                  {loc(x.nameEn, x.nameAr)}
                </option>
              ))}
            </select>
          )}
        </Field>
        {can('metamodel.manage') ? (
          <Button variant="primary" onClick={() => setCreating(true)}>
            <Icon name="plus" /> {t('mm.newRelationshipType')}
          </Button>
        ) : null}
      </div>
      <ErrorBox error={list.error} onRetry={list.reload} />
      <div className="atlas-surface table-scroll">
        {list.loading && !list.data ? <Loading /> : null}
        <table className="data-table">
          <caption className="sr-only">{t('mm.tabRelationships')}</caption>
          <thead>
            <tr>
              <th scope="col">{t('mm.relationshipType')}</th>
              <th scope="col">{t('mm.source')}</th>
              <th scope="col">{t('mm.relation')}</th>
              <th scope="col">{t('mm.target')}</th>
              <th scope="col">{t('mm.origin')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <td>{loc(r.nameEn, r.nameAr)}</td>
                <td>
                  <TypeBadge type={r.sourceType} />
                </td>
                <td>{t(`rel.${r.relation}`)}</td>
                <td>
                  <TypeBadge type={r.targetType} />
                </td>
                <td>{r.isStandard ? <Badge>{t('mm.standard')}</Badge> : <Badge tone="brand">{r.source === 'custom' ? t('mm.custom') : t('mm.extension')}</Badge>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.data && rows.length === 0 ? <Empty>{t('common.noResults')}</Empty> : null}
        <div className="pager">
          <span>{t('mm.countShown', { n: rows.length })}</span>
        </div>
      </div>
      {creating ? <RelationshipTypeDialog onClose={() => setCreating(false)} onDone={() => { setCreating(false); list.reload(); onChanged(); }} typeName={typeName} /> : null}
    </>
  );
}

function RelationshipTypeDialog({ onClose, onDone, typeName }: { onClose: () => void; onDone: () => void; typeName: (k: string) => string }) {
  const { t } = useI18n();
  const { types } = useCatalog();
  const { toast } = useToast();
  const onError = useErrorToast();
  const [relation, setRelation] = useState('association');
  const [source, setSource] = useState(types[0]?.key ?? '');
  const [target, setTarget] = useState(types[0]?.key ?? '');
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api('/metamodel/relationship-types', { method: 'POST', body: { relation, source, target } });
      toast(t('mm.relationshipTypeCreated'));
      onDone();
    } catch (err) {
      onError(err);
    }
  }
  const options = (
    <>
      {types.map((x) => (
        <option key={x.key} value={x.key}>
          {typeName(x.key)}
        </option>
      ))}
    </>
  );
  return (
    <Dialog
      title={t('mm.newRelationshipType')}
      onClose={onClose}
      actions={
        <button type="submit" form="rt-form" className="atlas-btn" data-variant="primary">
          {t('common.create')}
        </button>
      }
    >
      <form id="rt-form" className="stack" onSubmit={submit}>
        <Field label={t('mm.source')}>{(id) => <select id={id} className="field" value={source} onChange={(e) => setSource(e.target.value)}>{options}</select>}</Field>
        <Field label={t('mm.relation')}>
          {(id) => (
            <select id={id} className="field" value={relation} onChange={(e) => setRelation(e.target.value)}>
              {RELATIONS.map((r) => (
                <option key={r} value={r}>
                  {t(`rel.${r}`)}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label={t('mm.target')}>{(id) => <select id={id} className="field" value={target} onChange={(e) => setTarget(e.target.value)}>{options}</select>}</Field>
      </form>
    </Dialog>
  );
}

/* --------------------------------------------------------------- viewpoints */
function ViewpointsTab() {
  const { t, loc, fmtNumber } = useI18n();
  const { typeName } = useCatalog();
  const list = useFetch<any[]>('/metamodel/viewpoints');
  const [origin, setOrigin] = useState('');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const rows = (list.data ?? []).filter((v) => (!origin || v.origin === origin) && (!q || `${v.nameEn} ${v.nameAr}`.toLowerCase().includes(q.toLowerCase())));
  const covered = (list.data ?? []).filter((v) => v.typesWithoutObjects === 0).length;

  return (
    <>
      <div className="grid-3">
        <Metric label={t('mm.vpCatalogue')} value={fmtNumber(list.data?.length ?? 0)} />
        <Metric label={t('mm.vpFullyCovered')} value={fmtNumber(covered)} tone="success" hint={t('mm.vpFullyCoveredHint')} />
        <Metric label={t('mm.vpGaps')} value={fmtNumber((list.data?.length ?? 0) - covered)} tone="warning" hint={t('mm.vpGapsHint')} />
      </div>
      <div className="filter-bar" role="search">
        <Field label={t('common.search')}>{(id) => <input id={id} className="field" type="search" value={q} onChange={(e) => setQ(e.target.value)} />}</Field>
        <Field label={t('mm.vpOrigin')}>
          {(id) => (
            <select id={id} className="field" value={origin} onChange={(e) => setOrigin(e.target.value)}>
              <option value="">{t('common.all')}</option>
              {['archimate', 'togaf', 'nora'].map((o) => (
                <option key={o} value={o}>
                  {t(`origin.${o}`)}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>
      <ErrorBox error={list.error} onRetry={list.reload} />
      <div className="atlas-surface table-scroll">
        {list.loading && !list.data ? <Loading /> : null}
        <table className="data-table">
          <caption className="sr-only">{t('mm.tabViewpoints')}</caption>
          <thead>
            <tr>
              <th scope="col">{t('mm.viewpoint')}</th>
              <th scope="col">{t('mm.vpOrigin')}</th>
              <th scope="col">{t('mm.layer')}</th>
              <th scope="col" className="num">
                {t('mm.vpTypes')}
              </th>
              <th scope="col" className="num">
                {t('mm.objects')}
              </th>
              <th scope="col">{t('mm.vpCoverage')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((v) => (
              <Fragment key={v.key}>
                <tr>
                  <td>
                    <button type="button" className="link-btn" aria-expanded={open === v.key} onClick={() => setOpen(open === v.key ? null : v.key)}>
                      {loc(v.nameEn, v.nameAr)}
                    </button>
                  </td>
                  <td>
                    <Badge>{t(`origin.${v.origin}`)}</Badge>
                  </td>
                  <td>{v.domain === 'cross' ? <Badge>{t('layer.cross')}</Badge> : <LayerBadge layer={v.domain} />}</td>
                  <td className="num">{v.types.length}</td>
                  <td className="num">{v.instanceCount}</td>
                  <td>{v.typesWithoutObjects === 0 ? <Badge tone="success">{t('mm.vpCovered')}</Badge> : <Badge tone="warning">{t('mm.vpMissing', { n: v.typesWithoutObjects })}</Badge>}</td>
                </tr>
                {open === v.key ? (
                  <tr>
                    <td colSpan={6}>
                      <div className="pill-list">
                        {v.types.map((k: string) => (
                          <TypeBadge key={k} type={k} />
                        ))}
                      </div>
                      <p className="small">{typeName(v.types[0])}</p>
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            ))}
          </tbody>
        </table>
        {list.data && rows.length === 0 ? <Empty>{t('common.noResults')}</Empty> : null}
      </div>
    </>
  );
}

/* ---------------------------------------------------------- definition model */
function DefinitionTab() {
  const { t, loc, fmtNumber } = useI18n();
  const list = useFetch<any[]>('/metamodel/definition-model');
  const data = list.data ?? [];
  const byDomain = LAYERS.map((l) => ({ layer: l, items: data.filter((c) => c.domain === l) })).filter((g) => g.items.length);
  const populated = data.filter((c) => c.instanceCount > 0).length;
  return (
    <>
      <div className="grid-3">
        <Metric label={t('mm.components')} value={fmtNumber(data.length)} />
        <Metric label={t('mm.populated')} value={fmtNumber(populated)} tone="success" hint={t('mm.populatedHint')} />
        <Metric label={t('mm.notModelled')} value={fmtNumber(data.length - populated)} tone="warning" hint={t('mm.notModelledHint')} />
      </div>
      <ErrorBox error={list.error} onRetry={list.reload} />
      {list.loading && !list.data ? <Loading /> : null}
      {byDomain.map((g) => (
        <section key={g.layer} className="section" aria-labelledby={`dm-${g.layer}`}>
          <h2 id={`dm-${g.layer}`}>
            <LayerBadge layer={g.layer} /> <span className="small">{t('mm.componentCount', { n: g.items.length })}</span>
          </h2>
          <div className="grid-3" style={{ marginBottom: 0 }}>
            {g.items.map((c) => (
              <div key={c.key} className="atlas-metric" data-tone={c.instanceCount ? 'success' : 'warning'}>
                <p className="atlas-metric-label">{loc(c.nameEn, c.nameAr)}</p>
                <p className="atlas-metric-value">{fmtNumber(c.instanceCount)}</p>
                <div className="pill-list">
                  {c.types.map((k: string) => (
                    <TypeBadge key={k} type={k} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}

/* ---------------------------------------------------------------- templates */
function TemplatesTab({ onChanged }: { onChanged: () => void }) {
  const { t, loc, fmtDate } = useI18n();
  const { can } = useMe();
  const { reload } = useCatalog();
  const { toast } = useToast();
  const onError = useErrorToast();
  const list = useFetch<any[]>('/metamodel/templates');
  const [busy, setBusy] = useState<string | null>(null);
  async function apply(key: string) {
    setBusy(key);
    try {
      await api(`/metamodel/templates/${key}/apply`, { method: 'POST' });
      toast(t('mm.templateApplied'));
      list.reload();
      reload();
      onChanged();
    } catch (e) {
      onError(e);
    } finally {
      setBusy(null);
    }
  }
  return (
    <>
      <p className="small" style={{ marginBottom: 12 }}>
        {t('mm.templatesLede')}
      </p>
      <ErrorBox error={list.error} onRetry={list.reload} />
      {list.loading && !list.data ? <Loading /> : null}
      <div className="grid-2">
        {(list.data ?? []).map((tpl) => (
          <div key={tpl.key} className="atlas-surface" data-pad="true">
            <div className="row-between">
              <h3>{loc(tpl.nameEn, tpl.nameAr)}</h3>
              {tpl.appliedAt ? <Badge tone="success">{t('mm.applied', { date: fmtDate(tpl.appliedAt) })}</Badge> : null}
            </div>
            <p className="small">{loc(tpl.descriptionEn, tpl.descriptionAr)}</p>
            <div className="pill-list" style={{ margin: '8px 0 12px' }}>
              {tpl.objectTypes.map((o: any) => (
                <Badge key={o.key}>{loc(o.nameEn, o.nameAr)}</Badge>
              ))}
            </div>
            <p className="small">{t('mm.templateStats', { rels: tpl.relationshipTypeCount, attrs: tpl.extraAttributeCount })}</p>
            {can('metamodel.manage') && !tpl.appliedAt ? (
              <Button variant="primary" disabled={busy === tpl.key} onClick={() => apply(tpl.key)}>
                {t('mm.applyTemplate')}
              </Button>
            ) : null}
          </div>
        ))}
      </div>
    </>
  );
}
