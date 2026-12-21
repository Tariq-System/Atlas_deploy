import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { AuthCtx, Authenticated, RequirePermission } from '../common/auth-context';
import { Auth } from '../common/decorators';
import { AuditService } from '../audit/audit.service';
import { GovernanceService } from './governance.service';

@Controller('governance')
export class GovernanceController {
  constructor(
    private readonly gov: GovernanceService,
    private readonly audit: AuditService,
  ) {}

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

  @RequirePermission('repo.read')
  @Get('workflows/:key')
  workflow(@Auth() ctx: AuthCtx, @Param('key') key: string) {
    return this.gov.workflowDetail(ctx, key);
  }

  /** A new workflow, made as a draft copy of a published one. */
  @RequirePermission('workflow.manage')
  @Post('workflows')
  createWorkflow(@Auth() ctx: AuthCtx, @Body() body: any) {
    return this.gov.createWorkflow(ctx, body ?? {});
  }

  /** A new draft version of a published workflow. */
  @RequirePermission('workflow.manage')
  @Post('workflows/:key/versions')
  newVersion(@Auth() ctx: AuthCtx, @Param('key') key: string) {
    return this.gov.newWorkflowVersion(ctx, key);
  }

  @RequirePermission('workflow.manage')
  @Put('workflows/:key/draft')
  saveDraft(@Auth() ctx: AuthCtx, @Param('key') key: string, @Body() body: any) {
    return this.gov.saveWorkflowDraft(ctx, key, body?.definition);
  }

  @RequirePermission('workflow.manage')
  @Post('workflows/:key/publish')
  @HttpCode(200)
  publish(@Auth() ctx: AuthCtx, @Param('key') key: string) {
    return this.gov.publishWorkflow(ctx, key);
  }

  @RequirePermission('workflow.manage')
  @Delete('workflows/:key/draft')
  @HttpCode(200)
  discardDraft(@Auth() ctx: AuthCtx, @Param('key') key: string) {
    return this.gov.discardWorkflowDraft(ctx, key);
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

  /** The change log: every action that changed the system, with a unique number, status, source, writer, what changed and the date. */
  @RequirePermission('repo.read')
  @Get('change-log')
  changeLog(@Auth() ctx: AuthCtx, @Query('status') status?: string, @Query('source') source?: string, @Query('q') q?: string, @Query('limit') limit?: string, @Query('offset') offset?: string) {
    return this.audit.changeLog(ctx.orgId, { status, source, q, limit: Number(limit), offset: Number(offset) });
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
  @Get('change-sets/:id/review')
  review(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    return this.gov.review(ctx, id);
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
  @Delete('change-sets/:id')
  @HttpCode(200)
  remove(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    return this.gov.remove(ctx, id);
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
