'use client';
import { Badge, Dialog, Loading } from '@/components/ui';
import { useFetch } from '@/lib/api';
import { useI18n } from '@/i18n';

export type DetailKind = 'types' | 'relationships' | 'viewpoints' | 'components' | 'templates' | 'covered' | 'gaps' | 'populated' | 'unmodelled';

interface Row {
  label: string;
  value: string;
  tone?: string;
  hint?: string;
}

const PATH: Record<DetailKind, string> = {
  types: '/metamodel/object-types',
  relationships: '/metamodel/relationship-types',
  viewpoints: '/metamodel/viewpoints',
  covered: '/metamodel/viewpoints',
  gaps: '/metamodel/viewpoints',
  components: '/metamodel/definition-model',
  populated: '/metamodel/definition-model',
  unmodelled: '/metamodel/definition-model',
  templates: '/metamodel/templates',
};

/**
 * The figures behind a box of the metamodel page: every number comes from the same lists the tabs show, grouped so a click answers
 * "what is this number made of".
 */
export function MetricDetail({ kind, onClose }: { kind: DetailKind; onClose: () => void }) {
  const { t, loc, locale, fmtNumber } = useI18n();
  const res = useFetch<any[]>(PATH[kind]);
  const data = res.data;
  const n = fmtNumber;
  const group = <T,>(list: T[], key: (x: T) => string) => {
    const m = new Map<string, T[]>();
    for (const x of list) (m.get(key(x)) ?? m.set(key(x), []).get(key(x))!).push(x);
    return [...m.entries()];
  };

  let rows: Row[] = [];
  let title = '';
  if (data) {
    if (kind === 'types') {
      title = t('mm.objectTypes');
      rows = group(data, (x: any) => x.layer).map(([layer, list]) => ({
        label: t(`layer.${layer}`),
        value: t('mm.detail.types', { types: n(list.length), used: n(list.filter((x: any) => x.objectCount > 0).length), objects: n(list.reduce((s: number, x: any) => s + x.objectCount, 0)) }),
      }));
      rows.push({ label: t('mm.detail.standard'), value: n(data.filter((x: any) => x.isStandard).length) });
      rows.push({ label: t('mm.detail.added'), value: n(data.filter((x: any) => !x.isStandard).length) });
      rows.push({ label: t('mm.detail.empty'), value: n(data.filter((x: any) => x.objectCount === 0).length), tone: 'warning' });
    } else if (kind === 'relationships') {
      title = t('mm.relationshipTypes');
      rows = group(data, (x: any) => x.relation).map(([rel, list]) => ({ label: t(`rel.${rel}`), value: n(list.length) }));
      rows.push({ label: t('mm.detail.standard'), value: n(data.filter((x: any) => x.isStandard).length) });
      rows.push({ label: t('mm.detail.added'), value: n(data.filter((x: any) => !x.isStandard).length) });
    } else if (kind === 'viewpoints' || kind === 'covered' || kind === 'gaps') {
      title = kind === 'covered' ? t('mm.vpFullyCovered') : kind === 'gaps' ? t('mm.vpGaps') : t('mm.viewpoints');
      const list = kind === 'covered' ? data.filter((v: any) => v.typesWithoutObjects === 0) : kind === 'gaps' ? data.filter((v: any) => v.typesWithoutObjects > 0) : data;
      if (kind === 'viewpoints') {
        rows = group(data, (v: any) => v.origin).map(([origin, l]) => ({
          label: origin,
          value: t('mm.detail.views', { n: n(l.length), covered: n(l.filter((v: any) => v.typesWithoutObjects === 0).length) }),
        }));
      } else {
        rows = list.map((v: any) => ({ label: loc(v.nameEn, v.nameAr), value: kind === 'gaps' ? t('mm.detail.missing', { n: n(v.typesWithoutObjects) }) : t('mm.detail.typesOf', { n: n(v.types.length) }) }));
      }
    } else if (kind === 'components' || kind === 'populated' || kind === 'unmodelled') {
      title = kind === 'populated' ? t('mm.populated') : kind === 'unmodelled' ? t('mm.notModelled') : t('mm.components');
      const isEmpty = (c: any) => !(c.instanceCount > 0);
      const list = kind === 'populated' ? data.filter((c: any) => !isEmpty(c)) : kind === 'unmodelled' ? data.filter(isEmpty) : data;
      if (kind === 'components') {
        rows = group(data, (c: any) => c.domain).map(([domain, l]) => ({
          label: t(`layer.${domain}`),
          value: t('mm.detail.components', { n: n(l.length), filled: n(l.filter((c: any) => !isEmpty(c)).length) }),
        }));
      } else {
        rows = list.map((c: any) => ({ label: loc(c.nameEn, c.nameAr), value: t(`layer.${c.domain}`) }));
      }
    } else {
      title = t('mm.tabTemplates');
      rows = data.map((x: any) => ({
        label: locale === 'ar' ? x.nameAr : x.nameEn,
        value: x.appliedAt ? t('mm.detail.applied', { types: n(x.objectTypes.length), rels: n(x.relationshipTypeCount) }) : t('mm.detail.notApplied', { types: n(x.objectTypes.length), rels: n(x.relationshipTypeCount) }),
        tone: x.appliedAt ? 'success' : undefined,
      }));
    }
  }
  return (
    <Dialog title={title || t('common.loading')} onClose={onClose}>
      {!data ? (
        <Loading />
      ) : (
        <div className="table-scroll">
          <table className="data-table">
            <tbody>
              {rows.map((r, i) => (
                <tr key={`${r.label}-${i}`}>
                  <th scope="row">{r.label}</th>
                  <td>{r.tone ? <Badge tone={r.tone}>{r.value}</Badge> : r.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Dialog>
  );
}
