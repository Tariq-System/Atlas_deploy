import { Body, Controller, Delete, Get, Headers, HttpCode, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { AuthCtx, Authenticated, RequirePermission } from '../common/auth-context';
import { Auth } from '../common/decorators';
import { SmartCreateService } from './smart-create.service';
import { SttService } from './stt.service';

@Controller('smart-create')
export class SmartCreateController {
  constructor(
    private readonly smart: SmartCreateService,
    private readonly stt: SttService,
  ) {}

  /** Whether the language model is connected, and the limits the page must show. */
  @Authenticated()
  @Get('status')
  status() {
    return { ...this.smart.status(), sttEnabled: this.stt.enabled };
  }

  /** A recorded voice message (raw audio bytes) turned into text for the description box. Nothing is stored. */
  @Authenticated()
  @Post('transcribe')
  @HttpCode(200)
  transcribe(@Auth() ctx: AuthCtx, @Req() req: { body: unknown }, @Headers('content-type') contentType?: string, @Query('language') language?: string) {
    return this.stt.transcribe(ctx, req.body, contentType, language);
  }

  /** The existing systems that look like the one being described (asked before the model is). */
  @RequirePermission('changeset.create')
  @Post('check')
  @HttpCode(200)
  check(@Auth() ctx: AuthCtx, @Body() body: any) {
    return this.smart.check(ctx, body ?? {});
  }

  @RequirePermission('repo.read')
  @Get('proposals')
  list(@Auth() ctx: AuthCtx) {
    return this.smart.list(ctx);
  }

  /** Ask the model for a proposal. Nothing is written to the repository; the proposal is stored as a draft. */
  @RequirePermission('changeset.create')
  @Post('proposals')
  generate(@Auth() ctx: AuthCtx, @Body() body: any) {
    return this.smart.generate(ctx, body ?? {});
  }

  @RequirePermission('repo.read')
  @Get('proposals/:id')
  get(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    return this.smart.get(ctx, id);
  }

  @RequirePermission('changeset.create')
  @Patch('proposals/:id/items/:itemId')
  review(@Auth() ctx: AuthCtx, @Param('id') id: string, @Param('itemId') itemId: string, @Body() body: any) {
    return this.smart.reviewItem(ctx, id, itemId, body ?? {});
  }

  @RequirePermission('changeset.create')
  @Post('proposals/:id/accept-valid')
  @HttpCode(200)
  acceptValid(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    return this.smart.acceptValid(ctx, id);
  }

  @RequirePermission('changeset.create')
  @Post('proposals/:id/ai-review')
  @HttpCode(200)
  aiReview(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    return this.smart.aiReview(ctx, id);
  }

  /** Turn the accepted items into ONE change set and send it for approval (approval and application stay with the workflow). */
  @RequirePermission('changeset.create')
  @Post('proposals/:id/submit')
  @HttpCode(200)
  submit(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    return this.smart.submit(ctx, id);
  }

  /** Delete a proposal from the list (its change set is kept). */
  @RequirePermission('changeset.create')
  @Get('proposals/:id/deletion-impact')
  deletionImpact(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    return this.smart.deletionImpact(ctx, id);
  }

  @RequirePermission('changeset.create')
  @Delete('proposals/:id')
  remove(@Auth() ctx: AuthCtx, @Param('id') id: string, @Query('withObjects') withObjects?: string, @Query('force') force?: string) {
    return this.smart.remove(ctx, id, withObjects === 'true' || withObjects === '1', String(force ?? '').split(',').filter(Boolean));
  }

  @RequirePermission('changeset.create')
  @Post('proposals/:id/discard')
  @HttpCode(200)
  discard(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    return this.smart.discard(ctx, id);
  }
}
