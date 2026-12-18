import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { AuthCtx, RequirePermission } from '../common/auth-context';
import { Auth } from '../common/decorators';
import { DiagramsService } from './diagrams.service';

@Controller('diagrams')
export class DiagramsController {
  constructor(private readonly diagrams: DiagramsService) {}

  @RequirePermission('repo.read')
  @Get()
  list(@Auth() ctx: AuthCtx) {
    return this.diagrams.list(ctx);
  }

  @RequirePermission('diagram.write')
  @Post()
  create(@Auth() ctx: AuthCtx, @Body() body: any) {
    return this.diagrams.create(ctx, body);
  }

  /** Same or similar diagram names, shown while the name of a new diagram is typed. */
  @RequirePermission('repo.read')
  @Get('check-name')
  checkName(@Auth() ctx: AuthCtx, @Query('name') name?: string, @Query('exclude') exclude?: string) {
    return this.diagrams.checkName(ctx, name, exclude);
  }

  @RequirePermission('repo.read')
  @Get(':id')
  get(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    return this.diagrams.get(ctx, id);
  }

  @RequirePermission('diagram.write')
  @Put(':id')
  save(@Auth() ctx: AuthCtx, @Param('id') id: string, @Body() body: any) {
    return this.diagrams.save(ctx, id, body ?? {});
  }

  @RequirePermission('diagram.write')
  @Delete(':id')
  @HttpCode(200)
  remove(@Auth() ctx: AuthCtx, @Param('id') id: string, @Query('withElements') withElements?: string) {
    return this.diagrams.remove(ctx, id, withElements === 'true');
  }

  /** What deleting the diagram would take with it: its elements, which of them no other diagram draws, and their relationships. */
  @RequirePermission('repo.read')
  @Get(':id/deletion-impact')
  deletionImpact(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    return this.diagrams.deletionImpact(ctx, id);
  }

  @RequirePermission('repo.read')
  @Get(':id/versions')
  versions(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    return this.diagrams.versions(ctx, id);
  }

  @RequirePermission('diagram.write')
  @Post(':id/restore/:version')
  @HttpCode(200)
  restore(@Auth() ctx: AuthCtx, @Param('id') id: string, @Param('version') version: string) {
    return this.diagrams.restore(ctx, id, Number(version));
  }

  @RequirePermission('repo.read')
  @Post(':id/layout')
  @HttpCode(200)
  layout(@Auth() ctx: AuthCtx, @Param('id') id: string, @Body() body: { direction?: 'TB' | 'LR' }) {
    return this.diagrams.layout(ctx, id, body?.direction === 'LR' ? 'LR' : 'TB');
  }

  @RequirePermission('repo.read')
  @Get(':id/export')
  async export(@Auth() ctx: AuthCtx, @Param('id') id: string, @Query('format') format: string, @Query('lang') lang: string, @Res() res: Response) {
    const out = await this.diagrams.export(ctx, id, format === 'json' ? 'json' : 'svg', lang === 'ar' ? 'ar' : 'en');
    res.setHeader('content-type', `${out.contentType}; charset=utf-8`);
    res.setHeader('content-disposition', `attachment; filename*=UTF-8''${encodeURIComponent(out.filename)}`);
    res.send(out.body);
  }
}
