import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { AuthCtx, RequirePermission } from '../common/auth-context';
import { Auth } from '../common/decorators';
import { RepositoryService, WriteResult } from './repository.service';

/** 201 for a direct change, 202 when the edit was routed to the approval path. */
function reply(res: Response, r: WriteResult, created: boolean): WriteResult {
  res.status(r.routed ? 202 : created ? 201 : 200);
  return r;
}

@Controller('repository')
export class RepositoryController {
  constructor(private readonly repo: RepositoryService) {}

  @RequirePermission('repo.read')
  @Get('stats')
  stats(@Auth() ctx: AuthCtx) {
    return this.repo.stats(ctx);
  }

  @RequirePermission('repo.read')
  @Get('owners')
  owners(@Auth() ctx: AuthCtx) {
    return this.repo.owners(ctx);
  }

  @RequirePermission('repo.read')
  @Get('units')
  units(@Auth() ctx: AuthCtx) {
    return this.repo.units(ctx);
  }

  @RequirePermission('repo.read')
  @Get('objects')
  list(
    @Auth() ctx: AuthCtx,
    @Query('type') type?: string,
    @Query('q') q?: string,
    @Query('status') status?: string,
    @Query('owner') owner?: string,
    @Query('layer') layer?: string,
    @Query('unit') unit?: string,
    @Query('linkedTo') linkedTo?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
    @Query('ids') ids?: string,
  ) {
    return this.repo.list(ctx, { type, q, status, owner, layer, unit, linkedTo, limit: Number(limit), offset: Number(offset), ids: ids ? ids.split(',') : undefined });
  }

  @RequirePermission('repo.read')
  @Get('quality')
  quality(@Auth() ctx: AuthCtx) {
    return this.repo.quality(ctx);
  }

  @RequirePermission('repo.read')
  @Get('objects/:id/deletion-risk')
  deletionRisk(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    return this.repo.deletionRisk(ctx, id);
  }

  @RequirePermission('repo.read')
  @Get('objects/:id/impact')
  impact(@Auth() ctx: AuthCtx, @Param('id') id: string, @Query('depth') depth?: string) {
    return this.repo.impact(ctx, id, depth ? Number(depth) : undefined);
  }

  @RequirePermission('repo.read')
  @Get('objects/:id')
  get(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    return this.repo.get(ctx, id);
  }

  /** Same or similar names, and the opinion of the language model on the description: advice shown while the form is filled. */
  @RequirePermission('repo.read')
  @HttpCode(200)
  @Post('objects/check')
  check(@Auth() ctx: AuthCtx, @Body() body: any) {
    return this.repo.check(ctx, body ?? {});
  }

  @RequirePermission('repo.write')
  @Post('objects')
  async create(@Auth() ctx: AuthCtx, @Body() body: any, @Res({ passthrough: true }) res: Response) {
    const { changeSetId, ...payload } = body ?? {};
    await this.repo.assertNoRepeatedDescription(ctx, payload);
    return reply(res, await this.repo.write(ctx, { op: 'create_object', payload }, changeSetId), true);
  }

  @RequirePermission('repo.write')
  @Put('objects/:id')
  async update(@Auth() ctx: AuthCtx, @Param('id') id: string, @Body() body: any, @Res({ passthrough: true }) res: Response) {
    const { changeSetId, baseVersion, ...payload } = body ?? {};
    return reply(res, await this.repo.write(ctx, { op: 'update_object', targetId: id, baseVersion, payload }, changeSetId), false);
  }

  @RequirePermission('repo.write')
  @Delete('objects/:id')
  async remove(@Auth() ctx: AuthCtx, @Param('id') id: string, @Query('changeSetId') changeSetId: string | undefined, @Res({ passthrough: true }) res: Response) {
    return reply(res, await this.repo.write(ctx, { op: 'delete_object', targetId: id, payload: {} }, changeSetId), false);
  }

  @RequirePermission('repo.read')
  @Get('relationships')
  relationships(@Auth() ctx: AuthCtx, @Query('objectId') objectId?: string, @Query('limit') limit?: string) {
    return this.repo.relationships(ctx, { objectId, limit: Number(limit) });
  }

  @RequirePermission('repo.write')
  @Post('relationships')
  async createRelationship(@Auth() ctx: AuthCtx, @Body() body: any, @Res({ passthrough: true }) res: Response) {
    const { changeSetId, diagramId, ...payload } = body ?? {};
    return reply(res, await this.repo.write(ctx, { op: 'create_relationship', payload }, changeSetId, diagramId), true);
  }

  @RequirePermission('repo.write')
  @Delete('relationships/:id')
  @HttpCode(200)
  async deleteRelationship(@Auth() ctx: AuthCtx, @Param('id') id: string, @Query('changeSetId') changeSetId: string | undefined, @Res({ passthrough: true }) res: Response, @Query('diagramId') diagramId?: string) {
    return reply(res, await this.repo.write(ctx, { op: 'delete_relationship', targetId: id, payload: {} }, changeSetId, diagramId), false);
  }
}
