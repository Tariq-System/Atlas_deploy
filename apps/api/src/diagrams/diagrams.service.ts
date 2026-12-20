import { Injectable } from '@nestjs/common';
import { autoLayout, can } from '@bunyan/metamodel';
import { AuditService } from '../audit/audit.service';
import { AuthService } from '../auth/auth.service';
import { AuthCtx } from '../common/auth-context';
import { isUuid, str } from '../common/util';
import { compareNames } from '../common/names';
import { DbService, Q, json } from '../db/db.service';
import { badRequest, conflict, forbidden, notFound } from '../errors';
import { RepositoryService } from '../repository/repository.service';
import { deleteChangeSets } from '../governance/change-set-delete';

export interface DiagramNode {
  objectId: string;
  x: number;
  y: number;
}
export interface DiagramEdge {
  relation: string;
  sourceId: string;
  targetId: string;
}
export interface DiagramContent {
  nodes: DiagramNode[];
  edges: DiagramEdge[];
}

const MAX_NODES = 500;
const MAX_EDGES = 1500;
const NODE_W = 190;
const NODE_H = 58;

const LAYER_FILL: Record<string, { fill: string; stroke: string; text: string }> = {
  motivation: { fill: '#fdeede', stroke: '#c96d1d', text: '#9a4a10' },
  strategy: { fill: '#ece9fb', stroke: '#6f5fd8', text: '#43359a' },
  business: { fill: '#ece9fb', stroke: '#6f5fd8', text: '#43359a' },
  application: { fill: '#dff3f1', stroke: '#17998a', text: '#0c5a50' },
  technology: { fill: '#e0f5ea', stroke: '#157a47', text: '#11663a' },
  implementation: { fill: '#fdf1d3', stroke: '#c27a00', text: '#7c4a00' },
  other: { fill: '#eaeff6', stroke: '#76859e', text: '#46566e' },
};

const esc = (s: string) => s.replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[c]!);

@Injectable()
export class DiagramsService {
  constructor(
    private readonly db: DbService,
    private readonly audit: AuditService,
    private readonly auth: AuthService,
    private readonly repo: RepositoryService,
  ) {}

  private clean(raw: any): DiagramContent {
    const nodes: DiagramNode[] = [];
    const edges: DiagramEdge[] = [];
    const seen = new Set<string>();
    for (const n of Array.isArray(raw?.nodes) ? raw.nodes : []) {
      if (!isUuid(n?.objectId) || seen.has(n.objectId)) continue;
      const x = Number(n.x);
      const y = Number(n.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) throw badRequest('invalid_position');
      seen.add(n.objectId);
      nodes.push({ objectId: n.objectId, x: Math.round(x), y: Math.round(y) });
    }
    const ekeys = new Set<string>();
    for (const e of Array.isArray(raw?.edges) ? raw.edges : []) {
      if (!isUuid(e?.sourceId) || !isUuid(e?.targetId) || typeof e?.relation !== 'string') continue;
      if (!seen.has(e.sourceId) || !seen.has(e.targetId)) continue;
      const k = `${e.relation}|${e.sourceId}|${e.targetId}`;
      if (ekeys.has(k)) continue;
      ekeys.add(k);
      edges.push({ relation: e.relation.slice(0, 40), sourceId: e.sourceId, targetId: e.targetId });
    }
    if (nodes.length > MAX_NODES) throw badRequest('diagram_too_large', { max: MAX_NODES });
    if (edges.length > MAX_EDGES) throw badRequest('diagram_too_large', { max: MAX_EDGES });
    return { nodes, edges };
  }

  async list(ctx: AuthCtx) {
    return this.db.tx(ctx, async (q) =>
      (
        await q.query(
          `select d.id, d.name, d.viewpoint_key as "viewpointKey", d.description, d.version, d.updated_at as "updatedAt", u.name as "updatedByName",
                  jsonb_array_length(d.content->'nodes')::int as "nodeCount", jsonb_array_length(d.content->'edges')::int as "edgeCount"
           from diagrams d left join users u on u.id = d.updated_by order by d.updated_at desc`,
        )
      ).rows,
    );
  }

  /** Diagram with the objects and relationships it shows, and the state of each connection. */
  async get(ctx: AuthCtx, id: string) {
    if (!isUuid(id)) throw notFound('diagram_not_found');
    return this.db.tx(ctx, async (q) => {
      const d = (await q.query('select * from diagrams where id = $1', [id])).rows[0];
      if (!d) throw notFound('diagram_not_found');
      return this.hydrate(q, d);
    });
  }

  private async hydrate(q: Q, d: any) {
    const content: DiagramContent = d.content;
    const ids = content.nodes.map((n) => n.objectId);
    const objs = ids.length
      ? (await q.query('select id, type_key as "typeKey", name, name_ar as "nameAr", status, attributes from objects where id = any($1::uuid[])', [ids])).rows
      : [];
    const present = new Set(objs.map((o) => o.id));
    const rels = ids.length
      ? (
          await q.query('select id, relation, source_id as "sourceId", target_id as "targetId" from relationships where source_id = any($1::uuid[]) and target_id = any($1::uuid[])', [ids])
        ).rows
      : [];
    const relKey = new Map(rels.map((r) => [`${r.relation}|${r.sourceId}|${r.targetId}`, r.id]));
    const pendingItems = (
      await q.query(
        `select cs.id as "changeSetId", cs.number, i.payload from change_set_items i join change_sets cs on cs.id = i.change_set_id
         where i.op = 'create_relationship' and cs.status not in ('applied','rejected','withdrawn')`,
      )
    ).rows;
    const pendingKey = new Map(pendingItems.map((p) => [`${p.payload.relation}|${p.payload.sourceId}|${p.payload.targetId}`, p]));
    const edges = content.edges
      .filter((e) => present.has(e.sourceId) && present.has(e.targetId))
      .map((e) => {
        const k = `${e.relation}|${e.sourceId}|${e.targetId}`;
        const relationshipId = relKey.get(k) ?? null;
        const pending = relationshipId ? null : (pendingKey.get(k) ?? null);
        return { ...e, relationshipId, state: relationshipId ? 'saved' : pending ? 'pending' : 'missing', changeSetId: pending?.changeSetId ?? null, changeSetNumber: pending?.number ?? null };
      })
      .filter((e) => e.state !== 'missing');
    // relationships between shown objects that are not yet drawn
    const drawn = new Set(content.edges.map((e) => `${e.relation}|${e.sourceId}|${e.targetId}`));
    const undrawn = rels.filter((r) => !drawn.has(`${r.relation}|${r.sourceId}|${r.targetId}`));
    return {
      id: d.id,
      name: d.name,
      description: d.description,
      viewpointKey: d.viewpoint_key,
      version: d.version,
      updatedAt: d.updated_at,
      nodes: content.nodes.filter((n) => present.has(n.objectId)).map((n) => ({ ...n, object: objs.find((o) => o.id === n.objectId) })),
      edges,
      undrawnRelationships: undrawn,
    };
  }

  /** Diagrams with the same or a similar name, so that the same diagram is not created twice. */
  async checkName(ctx: AuthCtx, nameValue: unknown, excludeId?: string) {
    const name = str(nameValue, 200);
    const rows: any[] = await this.db.tx(ctx, async (q) => (await q.query('select id, name, viewpoint_key as "viewpointKey" from diagrams')).rows);
    const matches = rows
      .filter((r) => r.id !== excludeId)
      .map((r) => ({ id: r.id, name: r.name, viewpointKey: r.viewpointKey, match: compareNames(name, r.name) }))
      .filter((r) => r.match)
      .sort((a, b) => Number(b.match === 'exact') - Number(a.match === 'exact') || a.name.localeCompare(b.name))
      .slice(0, 8);
    return { matches };
  }

  async create(ctx: AuthCtx, input: { name?: string; description?: string; viewpointKey?: string; objectIds?: string[] }) {
    const name = str(input?.name, 200);
    if (!name) throw badRequest('name_required');
    const same = (await this.checkName(ctx, name)).matches.find((m) => m.match === 'exact');
    if (same) throw conflict('duplicate_diagram', { id: same.id, name: same.name });
    return this.db.tx(ctx, async (q) => {
      if (input.viewpointKey && !(await q.query('select 1 from viewpoints where key = $1', [input.viewpointKey])).rows.length) throw badRequest('unknown_viewpoint');
      let content: DiagramContent = { nodes: [], edges: [] };
      const ids = (input.objectIds ?? []).filter(isUuid).slice(0, 100);
      if (ids.length) content = await this.layoutFor(q, ids, true);
      const r = await q.query(
        `insert into diagrams(org_id, name, viewpoint_key, description, content, created_by, updated_by) values ($1,$2,$3,$4,$5::jsonb,$6,$6) returning id`,
        [ctx.orgId, name, input.viewpointKey ?? null, str(input.description, 2000) || null, json(content), ctx.userId],
      );
      await q.query('insert into diagram_versions(org_id, diagram_id, version, name, content, note, saved_by) values ($1,$2,1,$3,$4::jsonb,$5,$6)', [ctx.orgId, r.rows[0].id, name, json(content), 'created', ctx.userId]);
      await this.audit.log(q, this.auth.actor(ctx), { action: 'diagram.created', entityType: 'diagram', entityId: r.rows[0].id, details: { name } });
      return { id: r.rows[0].id };
    });
  }

  /** Build content (nodes laid out automatically, plus every existing relationship between them). */
  private async layoutFor(q: Q, ids: string[], withEdges: boolean): Promise<DiagramContent> {
    const rels = withEdges
      ? (await q.query('select relation, source_id as "sourceId", target_id as "targetId" from relationships where source_id = any($1::uuid[]) and target_id = any($1::uuid[])', [ids])).rows
      : [];
    const pos = autoLayout(ids.map((id) => ({ id, width: NODE_W, height: NODE_H })), rels.map((r) => ({ source: r.sourceId, target: r.targetId })));
    return { nodes: ids.map((id) => ({ objectId: id, x: Math.round(pos[id]?.x ?? 0), y: Math.round(pos[id]?.y ?? 0) })), edges: rels };
  }

  async save(ctx: AuthCtx, id: string, input: { name?: string; description?: string; content?: any; expectedVersion?: number; note?: string }) {
    if (!isUuid(id)) throw notFound('diagram_not_found');
    return this.db.tx(ctx, async (q) => {
      const d = (await q.query('select * from diagrams where id = $1 for update', [id])).rows[0];
      if (!d) throw notFound('diagram_not_found');
      if (input.expectedVersion !== undefined && Number(input.expectedVersion) !== Number(d.version)) throw conflict('diagram_version_conflict', { current: Number(d.version) });
      const name = input.name !== undefined ? str(input.name, 200) : d.name;
      if (!name) throw badRequest('name_required');
      const content = input.content !== undefined ? this.clean(input.content) : d.content;
      // only objects that exist may be placed on the canvas
      if (input.content !== undefined && content.nodes.length) {
        const found = (await q.query('select id from objects where id = any($1::uuid[])', [content.nodes.map((n: DiagramNode) => n.objectId)])).rows.length;
        if (found !== content.nodes.length) throw notFound('object_not_found');
      }
      const version = Number(d.version) + 1;
      await q.query(
        'update diagrams set name = $2, description = $3, content = $4::jsonb, version = $5, updated_by = $6, updated_at = now() where id = $1',
        [id, name, input.description !== undefined ? str(input.description, 2000) || null : d.description, json(content), version, ctx.userId],
      );
      await q.query('insert into diagram_versions(org_id, diagram_id, version, name, content, note, saved_by) values ($1,$2,$3,$4,$5::jsonb,$6,$7)', [ctx.orgId, id, version, name, json(content), str(input.note, 200) || null, ctx.userId]);
      await this.audit.log(q, this.auth.actor(ctx), { action: 'diagram.saved', entityType: 'diagram', entityId: id, details: { version, nodes: content.nodes.length, edges: content.edges.length } });
      return { id, version };
    });
  }

  /**
   * What deleting a diagram would take with it. A diagram only draws elements that live in the repository, and the same element is
   * usually drawn in several diagrams, so the elements that appear in no other diagram are the only ones that could go with it.
   */
  async deletionImpact(ctx: AuthCtx, id: string) {
    if (!isUuid(id)) throw notFound('diagram_not_found');
    return this.db.tx(ctx, async (q) => {
      const d = (await q.query('select id, name, content from diagrams where id = $1', [id])).rows[0];
      if (!d) throw notFound('diagram_not_found');
      const ids = [...new Set(((d.content?.nodes ?? []) as { objectId: string }[]).map((n) => n.objectId).filter(isUuid))];
      const rows = ids.length
        ? (
            await q.query(
              `select o.id, o.type_key as "typeKey", o.name, o.name_ar as "nameAr",
                      (select count(*)::int from relationships r where r.source_id = o.id or r.target_id = o.id) as relationships,
                      (select count(*)::int from diagrams x where x.id <> $2 and x.content->'nodes' @> jsonb_build_array(jsonb_build_object('objectId', o.id::text))) as "otherDiagrams",
                      (select count(*)::int from decision_elements e where e.object_id = o.id) as decisions,
                      (select count(*)::int from licenses l where l.asset_object_id = o.id) as licenses,
                      (select count(*)::int from departments p where p.org_object_id = o.id) as departments
               from objects o where o.id = any($1::uuid[]) order by o.type_key, o.name`,
              [ids, id],
            )
          ).rows
        : [];
      const elements = rows.map((o: any) => ({
        id: o.id,
        typeKey: o.typeKey,
        name: o.name,
        nameAr: o.nameAr,
        relationships: Number(o.relationships),
        otherDiagrams: Number(o.otherDiagrams),
        // an element is removed with the diagram only when no other diagram draws it and nothing else depends on it
        exclusive: Number(o.otherDiagrams) === 0,
        blocked: Number(o.decisions) ? 'decisions' : Number(o.licenses) ? 'licenses' : Number(o.departments) ? 'department' : null,
      }));
      const removable = elements.filter((e) => e.exclusive && !e.blocked);
      return {
        id: d.id,
        name: d.name,
        elements,
        summary: {
          elements: elements.length,
          shared: elements.filter((e) => !e.exclusive).length,
          removable: removable.length,
          blocked: elements.filter((e) => e.exclusive && e.blocked).length,
          relationshipsOfRemovable: removable.reduce((a, e) => a + e.relationships, 0),
        },
      };
    });
  }

  /**
   * Delete a diagram. With `withElements` the elements that appear in no other diagram go too, with their relationships, each one through
   * the repository path, so the review policy still applies: an element the policy sends to approval stays until it is approved.
   */
  async remove(ctx: AuthCtx, id: string, withElements = false) {
    if (!isUuid(id)) throw notFound('diagram_not_found');
    if (withElements && !can(ctx.role, 'repo.write')) throw forbidden('forbidden');
    const impact = withElements ? await this.deletionImpact(ctx, id) : null;
    let changeSetsDeleted: number[] = [];
    await this.db.tx(ctx, async (q) => {
      const r = await q.query('delete from diagrams where id = $1 returning name', [id]);
      if (!r.rows[0]) throw notFound('diagram_not_found');
      // the change sets proposed through this diagram that nobody applied go with it (an applied one is history and stays)
      const linked = (await q.query("select id from change_sets where diagram_id = $1 and status <> 'applied'", [id])).rows.map((c: any) => c.id as string);
      const gone = await deleteChangeSets(q, this.audit, this.auth.actor(ctx), linked, 'diagram_deleted');
      await this.audit.log(q, this.auth.actor(ctx), {
        action: 'diagram.deleted',
        entityType: 'diagram',
        entityId: id,
        details: { name: r.rows[0].name, withElements, changeSetsDeleted: gone.map((c) => Number(c.number)) },
      });
      changeSetsDeleted = gone.map((c) => Number(c.number));
    });
    const out = { ok: true, changeSetsDeleted, deleted: [] as string[], sentForApproval: [] as string[], kept: [] as { id: string; name: string; reason: string }[] };
    if (!impact) return out;
    for (const e of impact.elements) {
      if (!e.exclusive) out.kept.push({ id: e.id, name: e.name, reason: 'shared' });
      else if (e.blocked) out.kept.push({ id: e.id, name: e.name, reason: e.blocked });
      else {
        try {
          const w = await this.repo.write(ctx, { op: 'delete_object', targetId: e.id, payload: {} });
          (w.routed ? out.sentForApproval : out.deleted).push(e.name);
        } catch {
          out.kept.push({ id: e.id, name: e.name, reason: 'refused' });
        }
      }
    }
    return out;
  }

  async versions(ctx: AuthCtx, id: string) {
    if (!isUuid(id)) throw notFound('diagram_not_found');
    return this.db.tx(ctx, async (q) =>
      (
        await q.query(
          `select v.version, v.name, v.note, v.saved_at as "savedAt", u.name as "savedByName", jsonb_array_length(v.content->'nodes')::int as "nodeCount", jsonb_array_length(v.content->'edges')::int as "edgeCount"
           from diagram_versions v left join users u on u.id = v.saved_by where v.diagram_id = $1 order by v.version desc`,
          [id],
        )
      ).rows,
    );
  }

  /** Restore an older version: the old content becomes a new version, history is never rewritten. */
  async restore(ctx: AuthCtx, id: string, version: number) {
    if (!isUuid(id)) throw notFound('diagram_not_found');
    return this.db.tx(ctx, async (q) => {
      const v = (await q.query('select * from diagram_versions where diagram_id = $1 and version = $2', [id, version])).rows[0];
      if (!v) throw notFound('version_not_found');
      const d = (await q.query('select version from diagrams where id = $1 for update', [id])).rows[0];
      const next = Number(d.version) + 1;
      await q.query('update diagrams set name = $2, content = $3::jsonb, version = $4, updated_by = $5, updated_at = now() where id = $1', [id, v.name, json(v.content), next, ctx.userId]);
      await q.query('insert into diagram_versions(org_id, diagram_id, version, name, content, note, saved_by) values ($1,$2,$3,$4,$5::jsonb,$6,$7)', [ctx.orgId, id, next, v.name, json(v.content), `restored v${version}`, ctx.userId]);
      await this.audit.log(q, this.auth.actor(ctx), { action: 'diagram.restored', entityType: 'diagram', entityId: id, details: { from: version, to: next } });
      return { id, version: next };
    });
  }

  /** Auto-layout of the nodes of a saved diagram (positions only; nothing is saved). */
  async layout(ctx: AuthCtx, id: string, direction: 'TB' | 'LR' = 'TB') {
    const d = await this.get(ctx, id);
    const pos = autoLayout(
      d.nodes.map((n) => ({ id: n.objectId, width: NODE_W, height: NODE_H })),
      d.edges.map((e) => ({ source: e.sourceId, target: e.targetId })),
      { direction },
    );
    return { positions: Object.fromEntries(Object.entries(pos).map(([k, v]) => [k, { x: Math.round(v.x), y: Math.round(v.y) }])) };
  }

  /** Export as JSON or as a standalone SVG image. */
  async export(ctx: AuthCtx, id: string, format: 'svg' | 'json', lang: 'en' | 'ar') {
    const d = await this.get(ctx, id);
    await this.db.tx(ctx, (q) => this.audit.log(q, this.auth.actor(ctx), { action: 'diagram.exported', entityType: 'diagram', entityId: id, details: { format } }));
    if (format === 'json') {
      return {
        contentType: 'application/json',
        filename: `${d.name}.json`,
        body: JSON.stringify(
          {
            name: d.name,
            version: d.version,
            nodes: d.nodes.map((n) => ({ id: n.objectId, type: n.object?.typeKey, name: n.object?.name, nameAr: n.object?.nameAr, x: n.x, y: n.y })),
            edges: d.edges.map((e) => ({ relation: e.relation, source: e.sourceId, target: e.targetId, state: e.state })),
          },
          null,
          2,
        ),
      };
    }
    const types = (await this.db.tx(ctx, (q) => q.query('select key, layer, name_en, name_ar from object_types'))).rows;
    const typeMap = new Map(types.map((t) => [t.key, t]));
    const nodes = d.nodes;
    const minX = Math.min(0, ...nodes.map((n) => n.x)) - 30;
    const minY = Math.min(0, ...nodes.map((n) => n.y)) - 30;
    const maxX = Math.max(NODE_W, ...nodes.map((n) => n.x + NODE_W)) + 30;
    const maxY = Math.max(NODE_H, ...nodes.map((n) => n.y + NODE_H)) + 30;
    const byId = new Map(nodes.map((n) => [n.objectId, n]));
    const rtl = lang === 'ar';
    const parts: string[] = [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${minY} ${maxX - minX} ${maxY - minY}" width="${maxX - minX}" height="${maxY - minY}" direction="${rtl ? 'rtl' : 'ltr'}" font-family="Segoe UI, Tahoma, Arial, sans-serif">`,
      `<defs><marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#46566e"/></marker></defs>`,
      `<rect x="${minX}" y="${minY}" width="${maxX - minX}" height="${maxY - minY}" fill="#ffffff"/>`,
      `<title>${esc(d.name)}</title>`,
    ];
    for (const e of d.edges) {
      const s = byId.get(e.sourceId)!;
      const t = byId.get(e.targetId)!;
      const x1 = s.x + NODE_W / 2;
      const y1 = s.y + NODE_H / 2;
      const x2 = t.x + NODE_W / 2;
      const y2 = t.y + NODE_H / 2;
      parts.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#46566e" stroke-width="1.5" marker-end="url(#a)"${e.state === 'pending' ? ' stroke-dasharray="6 4"' : ''}/>`);
      parts.push(`<text x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 - 4}" font-size="11" text-anchor="middle" fill="#46566e">${esc(e.relation)}</text>`);
    }
    for (const n of nodes) {
      const t = typeMap.get(n.object?.typeKey ?? '');
      const c = LAYER_FILL[t?.layer ?? 'other'] ?? LAYER_FILL.other;
      const label = rtl ? (n.object?.nameAr ?? n.object?.name ?? '') : (n.object?.name ?? '');
      const sub = t ? (rtl ? t.name_ar : t.name_en) : '';
      parts.push(`<g><rect x="${n.x}" y="${n.y}" width="${NODE_W}" height="${NODE_H}" rx="8" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.5"/>`);
      parts.push(`<text x="${n.x + NODE_W / 2}" y="${n.y + 22}" font-size="11" text-anchor="middle" fill="${c.text}">${esc(sub)}</text>`);
      parts.push(`<text x="${n.x + NODE_W / 2}" y="${n.y + 42}" font-size="13" font-weight="600" text-anchor="middle" fill="#0f1b2d">${esc(label.slice(0, 26))}</text></g>`);
    }
    parts.push('</svg>');
    return { contentType: 'image/svg+xml', filename: `${d.name}.svg`, body: parts.join('\n') };
  }
}
