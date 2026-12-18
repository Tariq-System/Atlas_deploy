import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { AuthCtx, RequirePermission } from '../common/auth-context';
import { Auth } from '../common/decorators';
import { DecisionsService } from './decisions.service';

@Controller()
export class DecisionsController {
  constructor(private readonly decisions: DecisionsService) {}

  @RequirePermission('repo.read')
  @Get('decisions')
  list(@Auth() ctx: AuthCtx, @Query('status') status?: string, @Query('q') q?: string, @Query('filter') filter?: string, @Query('element') element?: string, @Query('limit') limit?: string, @Query('offset') offset?: string) {
    return this.decisions.list(ctx, { status, q, filter, element, limit: limit === undefined ? undefined : Number(limit), offset: offset === undefined ? undefined : Number(offset) });
  }

  @RequirePermission('repo.read')
  @Get('decisions/stats')
  stats(@Auth() ctx: AuthCtx) {
    return this.decisions.stats(ctx);
  }

  @RequirePermission('repo.read')
  @Get('decisions/:id')
  get(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    return this.decisions.get(ctx, id);
  }

  @RequirePermission('repo.read')
  @Get('decisions/:id/impact')
  impact(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    return this.decisions.impact(ctx, id);
  }

  @RequirePermission('decision.write')
  @Delete('decisions/:id')
  @HttpCode(200)
  discard(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    return this.decisions.discard(ctx, id);
  }

  @RequirePermission('repo.read')
  @Get('decisions/:id/export')
  async export(@Auth() ctx: AuthCtx, @Param('id') id: string, @Res() res: Response) {
    const out = await this.decisions.exportMarkdown(ctx, id);
    res.setHeader('content-type', 'text/markdown; charset=utf-8');
    res.setHeader('content-disposition', `attachment; filename="${out.filename.replace(/[^A-Za-z0-9._-]/g, '_')}"`);
    res.send(out.text);
  }

  @RequirePermission('decision.write')
  @Post('decisions')
  create(@Auth() ctx: AuthCtx, @Body() body: any) {
    return this.decisions.create(ctx, body ?? {});
  }

  @RequirePermission('decision.write')
  @Put('decisions/:id')
  update(@Auth() ctx: AuthCtx, @Param('id') id: string, @Body() body: any) {
    return this.decisions.update(ctx, id, body ?? {});
  }

  /** Suggestions from the language model for a draft: nothing is saved. */
  @RequirePermission('decision.write')
  @Post('decisions/:id/ai-assist')
  @HttpCode(200)
  aiAssist(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    return this.decisions.aiAssist(ctx, id);
  }

  @RequirePermission('decision.write')
  @Post('decisions/:id/supersede')
  supersede(@Auth() ctx: AuthCtx, @Param('id') id: string, @Body() body: any) {
    return this.decisions.supersede(ctx, id, String(body?.by ?? ''));
  }

  @RequirePermission('decision.write')
  @Post('decisions/:id/:action')
  act(@Auth() ctx: AuthCtx, @Param('id') id: string, @Param('action') action: string, @Body() body: any) {
    return this.decisions.act(ctx, id, action, body ?? {});
  }
}
