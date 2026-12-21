import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import { AuthCtx, RequirePermission } from '../common/auth-context';
import { Auth } from '../common/decorators';
import { DbService } from '../db/db.service';
import { MetamodelService } from './metamodel.service';
import { GapFixService } from './gap-fix.service';

@Controller('metamodel')
export class MetamodelController {
  constructor(
    private readonly mm: MetamodelService,
    private readonly db: DbService,
    private readonly gaps: GapFixService,
  ) {}

  @RequirePermission('metamodel.manage')
  @Put('object-types/:key')
  updateObjectType(@Auth() ctx: AuthCtx, @Param('key') key: string, @Body() body: any) {
    return this.mm.updateObjectType(ctx, key, body ?? {});
  }

  @RequirePermission('metamodel.manage')
  @Delete('object-types/:key')
  deleteObjectType(@Auth() ctx: AuthCtx, @Param('key') key: string) {
    return this.mm.deleteObjectType(ctx, key);
  }

  @RequirePermission('metamodel.manage')
  @Put('object-types/:key/attributes/:attr')
  updateAttribute(@Auth() ctx: AuthCtx, @Param('key') key: string, @Param('attr') attr: string, @Body() body: any) {
    return this.mm.updateAttribute(ctx, key, attr, body ?? {});
  }

  @RequirePermission('metamodel.manage')
  @Delete('object-types/:key/attributes/:attr')
  deleteAttribute(@Auth() ctx: AuthCtx, @Param('key') key: string, @Param('attr') attr: string) {
    return this.mm.deleteAttribute(ctx, key, attr);
  }

  @RequirePermission('metamodel.manage')
  @Put('relationship-types/:key')
  updateRelationshipType(@Auth() ctx: AuthCtx, @Param('key') key: string, @Body() body: any) {
    return this.mm.updateRelationshipType(ctx, key, body ?? {});
  }

  @RequirePermission('metamodel.manage')
  @Delete('relationship-types/:key')
  deleteRelationshipType(@Auth() ctx: AuthCtx, @Param('key') key: string) {
    return this.mm.deleteRelationshipType(ctx, key);
  }

  @RequirePermission('metamodel.manage')
  @Post('viewpoints')
  createViewpoint(@Auth() ctx: AuthCtx, @Body() body: any) {
    return this.mm.createViewpoint(ctx, body ?? {});
  }

  @RequirePermission('metamodel.manage')
  @Put('viewpoints/:key')
  updateViewpoint(@Auth() ctx: AuthCtx, @Param('key') key: string, @Body() body: any) {
    return this.mm.updateViewpoint(ctx, key, body ?? {});
  }

  @RequirePermission('metamodel.manage')
  @Delete('viewpoints/:key')
  deleteViewpoint(@Auth() ctx: AuthCtx, @Param('key') key: string) {
    return this.mm.deleteViewpoint(ctx, key);
  }

  @RequirePermission('metamodel.manage')
  @Post('definition-model')
  createComponent(@Auth() ctx: AuthCtx, @Body() body: any) {
    return this.mm.createComponent(ctx, body ?? {});
  }

  @RequirePermission('metamodel.manage')
  @Put('definition-model/:key')
  updateComponent(@Auth() ctx: AuthCtx, @Param('key') key: string, @Body() body: any) {
    return this.mm.updateComponent(ctx, key, body ?? {});
  }

  @RequirePermission('metamodel.manage')
  @Delete('definition-model/:key')
  deleteComponent(@Auth() ctx: AuthCtx, @Param('key') key: string) {
    return this.mm.deleteComponent(ctx, key);
  }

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

  /** The types the viewpoints need and the repository does not have (the gaps), with the viewpoints that need each. */
  @RequirePermission('repo.read')
  @Get('viewpoint-gaps')
  viewpointGaps(@Auth() ctx: AuthCtx, @Query('viewpoint') viewpoint?: string) {
    return this.gaps.missing(ctx, viewpoint);
  }

  /** The model drafts the missing objects when the repository shows they exist. Nothing is saved. */
  @RequirePermission('changeset.create')
  @Post('viewpoint-gaps/suggest')
  @HttpCode(200)
  suggestGaps(@Auth() ctx: AuthCtx, @Body() body: any) {
    return this.gaps.suggest(ctx, body ?? {});
  }

  /** The accepted drafts become one change set, sent for approval. */
  @RequirePermission('changeset.create')
  @Post('viewpoint-gaps/apply')
  @HttpCode(200)
  applyGaps(@Auth() ctx: AuthCtx, @Body() body: any) {
    return this.gaps.apply(ctx, body ?? {});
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
