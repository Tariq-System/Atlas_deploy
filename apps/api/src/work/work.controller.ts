import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { AuthCtx, Authenticated, RequirePermission } from '../common/auth-context';
import { Auth } from '../common/decorators';
import { NotificationsService } from '../notifications/notifications.service';
import { WorkService } from './work.service';

@Controller()
export class WorkController {
  constructor(
    private readonly work: WorkService,
    private readonly notifications: NotificationsService,
  ) {}

  // ---------------------------------------------------------- notifications

  @Authenticated()
  @Get('notifications')
  notificationsList(@Auth() ctx: AuthCtx, @Query('unread') unread?: string, @Query('limit') limit?: string, @Query('offset') offset?: string) {
    return this.notifications.list(ctx, { unread: unread === 'true' || unread === '1', limit: Number(limit), offset: Number(offset) });
  }

  @Authenticated()
  @Get('notifications/unread-count')
  async unread(@Auth() ctx: AuthCtx) {
    return { unread: await this.notifications.unreadCount(ctx) };
  }

  @Authenticated()
  @Post('notifications/read-all')
  @HttpCode(200)
  async readAll(@Auth() ctx: AuthCtx) {
    return { updated: await this.notifications.markAllRead(ctx) };
  }

  @Authenticated()
  @Post('notifications/:id/read')
  @HttpCode(200)
  async read(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    await this.notifications.markRead(ctx, id);
    return { ok: true };
  }

  // ------------------------------------------------------------------ tasks

  @Authenticated()
  @Get('tasks')
  tasks(@Auth() ctx: AuthCtx, @Query('scope') scope?: string, @Query('status') status?: string, @Query('limit') limit?: string, @Query('offset') offset?: string) {
    return this.work.listTasks(ctx, { scope, status, limit: Number(limit), offset: Number(offset) });
  }

  @RequirePermission('task.write')
  @Post('tasks')
  createTask(@Auth() ctx: AuthCtx, @Body() body: any) {
    return this.work.createTask(ctx, body ?? {});
  }

  @Authenticated()
  @Patch('tasks/:id')
  updateTask(@Auth() ctx: AuthCtx, @Param('id') id: string, @Body() body: any) {
    return this.work.updateTask(ctx, id, body ?? {});
  }

  @RequirePermission('repo.read')
  @Get('directory/users')
  users(@Auth() ctx: AuthCtx) {
    return this.work.users(ctx);
  }

  // --------------------------------------------------------- questionnaires

  @RequirePermission('repo.read')
  @Get('questionnaires')
  questionnaires(@Auth() ctx: AuthCtx) {
    return this.work.listQuestionnaires(ctx);
  }

  @RequirePermission('questionnaire.manage')
  @Post('questionnaires')
  createQuestionnaire(@Auth() ctx: AuthCtx, @Body() body: any) {
    return this.work.createQuestionnaire(ctx, body ?? {});
  }

  @RequirePermission('repo.read')
  @Get('questionnaires/:id')
  questionnaire(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    return this.work.getQuestionnaire(ctx, id);
  }

  @RequirePermission('questionnaire.respond')
  @Post('questionnaires/:id/respond')
  @HttpCode(200)
  respond(@Auth() ctx: AuthCtx, @Param('id') id: string, @Body() body: any) {
    return this.work.respond(ctx, id, body ?? {});
  }
}
