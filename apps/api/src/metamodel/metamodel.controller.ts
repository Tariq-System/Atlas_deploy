import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { AuthCtx, RequirePermission } from '../common/auth-context';
import { Auth } from '../common/decorators';
import { DbService } from '../db/db.service';
import { MetamodelService } from './metamodel.service';

@Controller('metamodel')
export class MetamodelController {
  constructor(
    private readonly mm: MetamodelService,
    private readonly db: DbService,
  ) {}

  @RequirePermission('repo.read')
  @Get('overview')
  overview(@Auth() ctx: AuthCtx) {
    return this.mm.overview(ctx);
  }

  @RequirePermission('repo.read')
  @Get('object-types')
  objectTypes(@Auth() ctx: AuthCtx) {
    return this.mm.objectTypes(ctx);
  }

  @RequirePermission('metamodel.manage')
  @Post('object-types')
  createObjectType(@Auth() ctx: AuthCtx, @Body() body: any) {
    return this.mm.createObjectType(ctx, body);
  }

  @RequirePermission('metamodel.manage')
  @Post('object-types/:key/attributes')
  addAttribute(@Auth() ctx: AuthCtx, @Param('key') key: string, @Body() body: any) {
    return this.mm.addAttribute(ctx, key, body);
  }

  @RequirePermission('repo.read')
  @Get('relationship-types')
  relationshipTypes(@Auth() ctx: AuthCtx, @Query('relation') relation?: string, @Query('type') type?: string) {
    return this.mm.relationshipTypes(ctx, { relation, type });
  }

  @RequirePermission('metamodel.manage')
  @Post('relationship-types')
  createRelationshipType(@Auth() ctx: AuthCtx, @Body() body: any) {
    return this.mm.createRelationshipType(ctx, body);
  }

  @RequirePermission('repo.read')
  @Get('viewpoints')
  viewpoints(@Auth() ctx: AuthCtx) {
    return this.mm.viewpoints(ctx);
  }

  @RequirePermission('repo.read')
  @Get('definition-model')
  definitionModel(@Auth() ctx: AuthCtx) {
    return this.mm.definitionModel(ctx);
  }

  @RequirePermission('repo.read')
  @Get('templates')
  templates(@Auth() ctx: AuthCtx) {
    return this.mm.templates(ctx);
  }

  @RequirePermission('metamodel.manage')
  @Post('templates/:key/apply')
  applyTemplate(@Auth() ctx: AuthCtx, @Param('key') key: string) {
    return this.mm.applyTemplate(ctx, key);
  }

  /** Validate a relationship before it is created (used by the diagram canvas for live feedback). */
  @RequirePermission('repo.read')
  @Post('validate-relationship')
  async validate(@Auth() ctx: AuthCtx, @Body() body: { relation?: string; sourceId?: string; targetId?: string }) {
    return this.db.tx(ctx, async (q) => {
      const rows = (await q.query('select id, type_key from objects where id = any($1::uuid[])', [[body?.sourceId, body?.targetId]])).rows;
      const s = rows.find((r) => r.id === body?.sourceId);
      const t = rows.find((r) => r.id === body?.targetId);
      if (!s || !t) return { ok: false, code: 'object_not_found' };
      return this.mm.checkRelationship(q, {
        relation: String(body?.relation ?? ''),
        sourceType: s.type_key,
        targetType: t.type_key,
        sourceId: s.id,
        targetId: t.id,
      });
    });
  }

  /** For a pair of objects, list the relation kinds the metamodel allows. */
  @RequirePermission('repo.read')
  @Post('allowed-relations')
  async allowed(@Auth() ctx: AuthCtx, @Body() body: { sourceId?: string; targetId?: string }) {
    return this.db.tx(ctx, async (q) => {
      const rows = (await q.query('select id, type_key from objects where id = any($1::uuid[])', [[body?.sourceId, body?.targetId]])).rows;
      const s = rows.find((r) => r.id === body?.sourceId);
      const t = rows.find((r) => r.id === body?.targetId);
      if (!s || !t) return { relations: [] };
      const r = await q.query(
        'select relation, name_en as "nameEn", name_ar as "nameAr" from relationship_types where source_type = $1 and target_type = $2 order by relation',
        [s.type_key, t.type_key],
      );
      return { relations: r.rows };
    });
  }
}
