import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { AuthCtx, Authenticated } from '../common/auth-context';
import { Auth } from '../common/decorators';
import { InventoryService } from './inventory.service';

/** Current-state inventory (حصر الوضع الراهن). The permissions are checked in the service, because several roles share most of the routes. */
@Controller('inventory')
export class InventoryController {
  constructor(private readonly inv: InventoryService) {}

  /** The templates (their fields, classes and closed lists), the statuses and the version of the definition. */
  @Authenticated()
  @Get('lookups')
  lookups() {
    return this.inv.lookups();
  }

  /** The dropdowns of the forms: repository objects of one kind, by name or identifier. */
  @Authenticated()
  @Get('search')
  search(@Auth() ctx: AuthCtx, @Query('kind') kind: string, @Query('q') q?: string, @Query('parentId') parentId?: string) {
    return this.inv.search(ctx, kind, q, parentId);
  }

  @Authenticated()
  @Get('recipients')
  recipients(@Auth() ctx: AuthCtx, @Query('departmentId') departmentId: string) {
    return this.inv.eligibleRecipients(ctx, departmentId);
  }

  @Authenticated()
  @Post('explain')
  @HttpCode(200)
  explain(@Auth() ctx: AuthCtx, @Body() body: any) {
    return this.inv.explain(ctx, body);
  }

  @Authenticated()
  @Get('requests')
  list(
    @Auth() ctx: AuthCtx,
    @Query('status') status?: string,
    @Query('template') template?: string,
    @Query('department') department?: string,
    @Query('mine') mine?: string,
    @Query('createdByMe') createdByMe?: string,
    @Query('q') q?: string,
    @Query('overdue') overdue?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.inv.list(ctx, { status, template, department, mine: mine === 'true' || mine === '1', createdByMe: createdByMe === 'true' || createdByMe === '1', q, overdue: overdue === 'true' || overdue === '1', limit: Number(limit), offset: Number(offset) });
  }

  @Authenticated()
  @Post('requests')
  create(@Auth() ctx: AuthCtx, @Body() body: any) {
    return this.inv.create(ctx, body ?? {});
  }

  @Authenticated()
  @Get('requests/:id')
  get(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    return this.inv.get(ctx, id);
  }

  @Authenticated()
  @Patch('requests/:id')
  update(@Auth() ctx: AuthCtx, @Param('id') id: string, @Body() body: any) {
    return this.inv.update(ctx, id, body ?? {});
  }

  /** What waits for the caller: the count for the menu and the rows of the follow-up board. */
  @Authenticated()
  @Get('attention')
  attention(@Auth() ctx: AuthCtx) {
    return this.inv.attention(ctx);
  }

  @Authenticated()
  @Post('requests/:id/suggestions')
  @HttpCode(200)
  suggestions(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    return this.inv.suggestions(ctx, id);
  }

  @Authenticated()
  @Get('requests/:id/deletion-impact')
  deletionImpact(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    return this.inv.deletionImpact(ctx, id);
  }

  @Authenticated()
  @Delete('requests/:id')
  @HttpCode(200)
  remove(@Auth() ctx: AuthCtx, @Param('id') id: string, @Query('withObjects') withObjects?: string, @Query('force') force?: string) {
    return this.inv.remove(ctx, id, withObjects === 'true' || withObjects === '1', String(force ?? '').split(',').filter(Boolean));
  }

  @Authenticated()
  @Post('requests/:id/send')
  @HttpCode(200)
  send(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    return this.inv.send(ctx, id);
  }

  @Authenticated()
  @Post('requests/:id/items')
  addItem(@Auth() ctx: AuthCtx, @Param('id') id: string, @Body() body: any) {
    return this.inv.addItem(ctx, id, body ?? {});
  }

  @Authenticated()
  @Put('requests/:id/items/:itemId')
  updateItem(@Auth() ctx: AuthCtx, @Param('id') id: string, @Param('itemId') itemId: string, @Body() body: any) {
    return this.inv.updateItem(ctx, id, itemId, body ?? {});
  }

  @Authenticated()
  @Delete('requests/:id/items/:itemId')
  @HttpCode(200)
  removeItem(@Auth() ctx: AuthCtx, @Param('id') id: string, @Param('itemId') itemId: string) {
    return this.inv.removeItem(ctx, id, itemId);
  }

  @Authenticated()
  @Put('requests/:id/no-items')
  setNoItems(@Auth() ctx: AuthCtx, @Param('id') id: string, @Body() body: { reason?: string }) {
    return this.inv.setNoItems(ctx, id, body?.reason);
  }

  @Authenticated()
  @Post('requests/:id/submit')
  @HttpCode(200)
  submit(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    return this.inv.submit(ctx, id);
  }

  @Authenticated()
  @Post('requests/:id/return')
  @HttpCode(200)
  returnRequest(@Auth() ctx: AuthCtx, @Param('id') id: string, @Body() body: any) {
    return this.inv.returnRequest(ctx, id, body ?? {});
  }

  @Authenticated()
  @Post('requests/:id/approve')
  @HttpCode(200)
  approve(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    return this.inv.approve(ctx, id);
  }

  @Authenticated()
  @Post('requests/:id/extend')
  @HttpCode(200)
  extend(@Auth() ctx: AuthCtx, @Param('id') id: string, @Body() body: any) {
    return this.inv.extend(ctx, id, body ?? {});
  }

  @Authenticated()
  @Post('requests/:id/reassign')
  @HttpCode(200)
  reassign(@Auth() ctx: AuthCtx, @Param('id') id: string, @Body() body: { recipientUserId?: string }) {
    return this.inv.reassign(ctx, id, String(body?.recipientUserId ?? ''));
  }
}
