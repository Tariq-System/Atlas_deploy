import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { AuthCtx, Authenticated, RequirePermission } from '../common/auth-context';
import { Auth } from '../common/decorators';
import { GovernanceService } from './governance.service';

@Controller('governance')
export class GovernanceController {
  constructor(private readonly gov: GovernanceService) {}

  @RequirePermission('repo.read')
  @Get('policy')
  policy(@Auth() ctx: AuthCtx) {
    return this.gov.getPolicy(ctx);
  }

  @RequirePermission('policy.manage')
  @Put('policy')
  savePolicy(@Auth() ctx: AuthCtx, @Body() body: any) {
    return this.gov.savePolicy(ctx, body);
  }

  @RequirePermission('repo.read')
  @Get('workflows')
  workflows(@Auth() ctx: AuthCtx) {
    return this.gov.workflows(ctx);
  }

  @RequirePermission('workflow.manage')
  @Put('workflows/:key')
  setWorkflow(@Auth() ctx: AuthCtx, @Param('key') key: string, @Body() body: { enabled?: boolean }) {
    return this.gov.setWorkflowEnabled(ctx, key, !!body?.enabled);
  }

  @RequirePermission('repo.read')
  @Get('summary')
  summary(@Auth() ctx: AuthCtx) {
    return this.gov.summary(ctx);
  }

  @RequirePermission('repo.read')
  @Get('inbox')
  inbox(@Auth() ctx: AuthCtx) {
    return this.gov.inbox(ctx);
  }

  @RequirePermission('repo.read')
  @Get('change-sets')
  list(
    @Auth() ctx: AuthCtx,
    @Query('status') status?: string,
    @Query('mine') mine?: string,
    @Query('source') source?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.gov.list(ctx, { status, source, mine: mine === 'true' || mine === '1', limit: Number(limit), offset: Number(offset) });
  }

  @RequirePermission('changeset.create')
  @Post('change-sets')
  create(@Auth() ctx: AuthCtx, @Body() body: any) {
    return this.gov.create(ctx, body);
  }

  @RequirePermission('repo.read')
  @Get('change-sets/:id')
  get(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    return this.gov.get(ctx, id);
  }

  @RequirePermission('changeset.create')
  @Patch('change-sets/:id')
  update(@Auth() ctx: AuthCtx, @Param('id') id: string, @Body() body: any) {
    return this.gov.updateMeta(ctx, id, body);
  }

  @RequirePermission('changeset.create')
  @Post('change-sets/:id/items')
  addItem(@Auth() ctx: AuthCtx, @Param('id') id: string, @Body() body: any) {
    return this.gov.addItem(ctx, id, body);
  }

  @RequirePermission('changeset.create')
  @Delete('change-sets/:id/items/:itemId')
  @HttpCode(200)
  removeItem(@Auth() ctx: AuthCtx, @Param('id') id: string, @Param('itemId') itemId: string) {
    return this.gov.removeItem(ctx, id, itemId);
  }

  @Authenticated()
  @Post('change-sets/:id/transition')
  @HttpCode(200)
  transition(@Auth() ctx: AuthCtx, @Param('id') id: string, @Body() body: { transition?: string; comment?: string }) {
    return this.gov.transition(ctx, id, String(body?.transition ?? ''), body?.comment);
  }
}
