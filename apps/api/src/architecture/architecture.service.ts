import { Injectable } from '@nestjs/common';
import { AuthCtx } from '../common/auth-context';
import { DbService } from '../db/db.service';
import { badRequest } from '../errors';

export interface ViewDef {
  key: string;
  en: string;
  ar: string;
  purposeEn: string;
  purposeAr: string;
  /** Element types drawn in the view. */
  types: string[];
  /** Relationship kinds drawn; null draws every kind between the chosen elements. */
  relations: string[] | null;
}

/**
 * The twelve architecture views of the platform. A view is a selection of elements and relationships for one purpose; the
 * drawing is generated from the repository each time, so it never goes out of date.
 */
export const VIEWS: ViewDef[] = [
  { key: 'business_capability', en: 'Business Capability View', ar: 'منظر قدرات الأعمال', purposeEn: 'Shows the capabilities of the business.', purposeAr: 'عرض قدرات الأعمال.', types: ['capability', 'value_stream', 'resource', 'course_of_action'], relations: null },
  { key: 'business_process', en: 'Business Process View', ar: 'منظر عمليات الأعمال', purposeEn: 'Shows business processes and how they connect.', purposeAr: 'عرض عمليات الأعمال وترابطها.', types: ['business_process', 'business_function', 'business_event', 'business_interaction', 'business_role'], relations: null },
  { key: 'organization', en: 'Organization View', ar: 'منظر الهيكل التنظيمي', purposeEn: 'Shows the organization structure and responsibilities.', purposeAr: 'عرض الهيكل التنظيمي والمسؤوليات.', types: ['organization_unit', 'business_actor', 'business_role', 'business_collaboration', 'location'], relations: null },
  { key: 'business_service', en: 'Business Service View', ar: 'منظر خدمات الأعمال', purposeEn: 'Shows the services provided to beneficiaries.', purposeAr: 'عرض الخدمات المقدمة للمستفيدين.', types: ['business_service', 'business_interface', 'product', 'contract', 'business_process', 'business_actor'], relations: null },
  { key: 'application_landscape', en: 'Application Landscape View', ar: 'منظر مشهد التطبيقات', purposeEn: 'Shows the systems, applications and their components.', purposeAr: 'عرض الأنظمة والتطبيقات ومكوناتها.', types: ['application_component', 'application_collaboration', 'application_service', 'application_interface'], relations: null },
  { key: 'application_integration', en: 'Application Integration View', ar: 'منظر تكامل التطبيقات', purposeEn: 'Shows the integration between systems.', purposeAr: 'عرض التكامل بين الأنظمة.', types: ['application_component', 'application_interface', 'application_service', 'application_collaboration'], relations: ['flow', 'serving', 'triggering', 'association'] },
  { key: 'data_architecture', en: 'Data Architecture View', ar: 'منظر بنية البيانات', purposeEn: 'Shows data entities and their relationships.', purposeAr: 'عرض كيانات البيانات وعلاقاتها.', types: ['data_object', 'business_object', 'application_component'], relations: ['access', 'realization', 'association', 'composition', 'aggregation', 'specialization'] },
  { key: 'data_flow', en: 'Data Flow View', ar: 'منظر تدفق البيانات', purposeEn: 'Shows how data flows between systems.', purposeAr: 'عرض تدفق البيانات بين الأنظمة.', types: ['application_component', 'data_object', 'node'], relations: ['flow', 'access'] },
  { key: 'technology_infrastructure', en: 'Technology Infrastructure View', ar: 'منظر البنية التحتية التقنية', purposeEn: 'Shows the infrastructure and technologies.', purposeAr: 'عرض البنية التحتية والتقنيات.', types: ['node', 'device', 'system_software', 'technology_service', 'technology_interface', 'communication_network', 'path', 'artifact', 'equipment', 'facility'], relations: null },
  { key: 'security', en: 'Security Architecture View', ar: 'منظر البنية الأمنية', purposeEn: 'Shows security controls and elements.', purposeAr: 'عرض الضوابط والعناصر الأمنية.', types: ['requirement', 'constraint', 'principle', 'assessment', 'application_component', 'node', 'system_software'], relations: ['realization', 'influence', 'association', 'serving'] },
  { key: 'dependency_impact', en: 'Dependency & Impact View', ar: 'منظر الاعتماديات وأثر التغيير', purposeEn: 'Shows dependencies and analyses the impact of change.', purposeAr: 'عرض الاعتماديات وتحليل أثر التغيير.', types: ['application_component', 'application_service', 'data_object', 'node', 'system_software', 'device', 'technology_service', 'business_process'], relations: ['serving', 'flow', 'triggering', 'access', 'realization', 'assignment'] },
  { key: 'strategy_roadmap', en: 'Strategy & Roadmap View', ar: 'منظر الاستراتيجية وخارطة الطريق', purposeEn: 'Shows strategic links and the roadmap.', purposeAr: 'عرض الارتباط الاستراتيجي وخارطة الطريق.', types: ['goal', 'outcome', 'capability', 'course_of_action', 'work_package', 'plateau', 'gap', 'deliverable'], relations: ['influence', 'realization', 'association', 'aggregation', 'triggering', 'serving'] },
];

/** Largest number of elements one generated view draws, so a drawing stays readable. */
const VIEW_LIMIT = 40;

@Injectable()
export class ArchitectureService {
  constructor(private readonly db: DbService) {}

  views(ctx: AuthCtx) {
    return this.db.tx(ctx, async (q) => {
      const counts = new Map<string, number>((await q.query("select type_key, count(*)::int as n from objects where status = 'active' group by 1")).rows.map((r: any) => [r.type_key, r.n]));
      return VIEWS.map((v) => ({ ...v, objects: v.types.reduce((n, t) => n + (counts.get(t) ?? 0), 0), typesWithObjects: v.types.filter((t) => (counts.get(t) ?? 0) > 0).length }));
    });
  }

  /** Generate the drawing of one view from the repository: elements of the view's types and the relationships between them. */
  async view(ctx: AuthCtx, key: string) {
    const def = VIEWS.find((v) => v.key === key);
    if (!def) throw badRequest('unknown_view');
    return this.db.tx(ctx, async (q) => {
      const all = (await q.query("select id, type_key as \"typeKey\", name, name_ar as \"nameAr\" from objects where status = 'active' and type_key = any($1::text[])", [def.types])).rows as any[];
      const ids = all.map((o) => o.id);
      const rels = ids.length
        ? ((await q.query('select id, relation, source_id as source, target_id as target from relationships where source_id = any($1::uuid[]) and target_id = any($1::uuid[])', [ids])).rows as any[]).filter((r) => !def.relations || def.relations.includes(r.relation))
        : [];
      // when more than the limit exist, keep the best connected elements
      const degree = new Map<string, number>();
      for (const r of rels) {
        degree.set(r.source, (degree.get(r.source) ?? 0) + 1);
        degree.set(r.target, (degree.get(r.target) ?? 0) + 1);
      }
      const nodes = [...all].sort((a, b) => (degree.get(b.id) ?? 0) - (degree.get(a.id) ?? 0) || a.name.localeCompare(b.name)).slice(0, VIEW_LIMIT);
      const shown = new Set(nodes.map((n) => n.id));
      const edges = rels.filter((r) => shown.has(r.source) && shown.has(r.target));
      const present = new Set(all.map((o) => o.typeKey));
      return { view: def, nodes, edges, total: all.length, shown: nodes.length, limit: VIEW_LIMIT, missingTypes: def.types.filter((t) => !present.has(t)) };
    });
  }

  /**
   * The roadmap by year: what is dated in the platform. Projects run from their start year for their length; licences count in the
   * year they expire and the year their next payment falls; elements with a target date (work packages, plateaus, deliverables...)
   * count in the year of that date; the review date of an architecture decision counts in its year, with the date. Only titles are
   * returned; each carries the page it opens.
   */
  async roadmap(ctx: AuthCtx) {
    return this.db.tx(ctx, async (q) => {
      const items: { year: number; kind: string; title: string; titleAr: string | null; href: string; note?: string; date?: string; due?: boolean }[] = [];
      const projects = (await q.query("select id, seq::text as seq, title, start_year as \"startYear\", years, execution_status as \"executionStatus\" from project_requests where status = 'approved' and execution_status <> 'cancelled'")).rows as any[];
      for (const p of projects) {
        for (let i = 0; i < Math.max(1, p.years); i++) {
          items.push({ year: p.startYear + i, kind: 'project', title: `#${p.seq} ${p.title}`, titleAr: null, href: `/requests/${p.id}`, note: i === 0 ? 'starts' : i === p.years - 1 ? 'ends' : 'continues' });
        }
      }
      const lic = (await q.query("select id, name, extract(year from expiry_date)::int as ey, extract(year from next_payment_date)::int as py from licenses")).rows as any[];
      for (const l of lic) {
        if (l.ey) items.push({ year: l.ey, kind: 'license_expiry', title: l.name, titleAr: null, href: '/licenses?filter=attention', note: 'expires' });
        if (l.py) items.push({ year: l.py, kind: 'license_payment', title: l.name, titleAr: null, href: '/licenses', note: 'payment' });
      }
      const objs = (await q.query("select id, name, name_ar as \"nameAr\", type_key as \"typeKey\", extract(year from (attributes->>'target_date')::date)::int as y from objects where status = 'active' and attributes->>'target_date' ~ '^\\d{4}-\\d{2}-\\d{2}$'")).rows as any[];
      for (const o of objs) items.push({ year: o.y, kind: 'element', title: o.name, titleAr: o.nameAr, href: `/repository/${o.id}`, note: o.typeKey });
      // the review date of an architecture decision: it counts in the year of that date, beside the other dated work
      const reviews = (await q.query("select id, number, title, status, to_char(revisit_date, 'YYYY-MM-DD') as date, extract(year from revisit_date)::int as y, revisit_date <= current_date as due from decisions where revisit_date is not null and status in ('draft','in_review','approved','implemented','verified')")).rows as any[];
      for (const d of reviews) items.push({ year: d.y, kind: 'decision_review', title: `ADR-${String(d.number).padStart(4, '0')} ${d.title}`, titleAr: null, href: `/decisions/${d.id}`, note: d.status, date: d.date, due: Boolean(d.due) && ['approved', 'implemented', 'verified'].includes(d.status) });
      // the review date of an inventory request counts in its year, beside the other dated work
      const inv = (
        await q.query(
          `select r.id, r.number, r.status, to_char(r.review_at, 'YYYY-MM-DD') as date, extract(year from r.review_at)::int as y, r.review_at <= current_date and r.status <> 'APPLIED' as due,
                  d.name_en as "deptEn", d.name_ar as "deptAr"
           from inventory_requests r join departments d on d.id = r.department_id where r.review_at is not null`,
        )
      ).rows as any[];
      for (const r of inv) items.push({ year: r.y, kind: 'inventory_review', title: `Current-state inventory #${r.number} — ${r.deptEn}`, titleAr: `حصر الوضع الراهن #${r.number} — ${r.deptAr}`, href: `/inventory/${r.id}`, note: r.status, date: r.date, due: r.due });
      const now = new Date().getFullYear();
      const years = new Set<number>([now, now + 1, now + 2]);
      for (const i of items) years.add(i.year);
      return {
        currentYear: now,
        years: [...years].sort((a, b) => a - b).map((y) => ({ year: y, items: items.filter((i) => i.year === y).sort((a, b) => a.kind.localeCompare(b.kind) || (a.date ?? '').localeCompare(b.date ?? '') || a.title.localeCompare(b.title)) })),
        total: items.length,
      };
    });
  }
}
