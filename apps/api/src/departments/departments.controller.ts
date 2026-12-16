import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import { AuthCtx, Authenticated, RateLimit, RequirePermission } from '../common/auth-context';
import { Auth } from '../common/decorators';
import { DepartmentsService } from './departments.service';

@Controller()
export class DepartmentsController {
  constructor(private readonly svc: DepartmentsService) {}

  // ------------------------------------------------------------ departments

  @RequirePermission('dept.view')
  @Get('supervision')
  supervision(@Auth() ctx: AuthCtx) {
    return this.svc.supervision(ctx);
  }

  @RequirePermission('dept.view')
  @Get('departments')
  list(@Auth() ctx: AuthCtx) {
    return this.svc.list(ctx);
  }

  @RequirePermission('dept.manage')
  @Post('departments')
  create(@Auth() ctx: AuthCtx, @Body() body: any) {
    return this.svc.create(ctx, body ?? {});
  }

  @RequirePermission('dept.view')
  @Get('departments/:id')
  get(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    return this.svc.get(ctx, id);
  }

  @RequirePermission('dept.manage')
  @Put('departments/:id')
  update(@Auth() ctx: AuthCtx, @Param('id') id: string, @Body() body: any) {
    return this.svc.update(ctx, id, body ?? {});
  }

  @RequirePermission('dept.manage')
  @Delete('departments/:id')
  remove(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    return this.svc.remove(ctx, id);
  }

  // ---------------------------------------------------------------- profile

  @Authenticated()
  @RateLimit('sensitive')
  @Post('departments/:id/profile/analyze')
  @HttpCode(200)
  analyze(@Auth() ctx: AuthCtx, @Param('id') id: string, @Body() body: any) {
    return this.svc.analyzeProfile(ctx, id, body ?? {});
  }

  @Authenticated()
  @Put('departments/:id/profile')
  saveProfile(@Auth() ctx: AuthCtx, @Param('id') id: string, @Body() body: any) {
    return this.svc.saveProfile(ctx, id, body ?? {});
  }

  // --------------------------------------------------------------- requests

  @RequirePermission('dept.view')
  @Get('requests')
  requests(@Auth() ctx: AuthCtx, @Query('scope') scope?: string, @Query('status') status?: string, @Query('department') department?: string, @Query('limit') limit?: string, @Query('offset') offset?: string) {
    return this.svc.listRequests(ctx, { scope, status, department, limit: Number(limit), offset: Number(offset) });
  }

  @Authenticated()
  @RateLimit('sensitive')
  @Post('departments/:id/requests')
  submit(@Auth() ctx: AuthCtx, @Param('id') id: string, @Body() body: any) {
    return this.svc.submit(ctx, id, body ?? {});
  }

  @Authenticated()
  @Get('requests/attention')
  attention(@Auth() ctx: AuthCtx) {
    return this.svc.attention(ctx);
  }

  @RequirePermission('dept.manage')
  @Put('departments/:id/delegates')
  delegates(@Auth() ctx: AuthCtx, @Param('id') id: string, @Body() body: any) {
    return this.svc.setDelegates(ctx, id, body ?? {});
  }

  @RequirePermission('dept.view')
  @Get('requests/:id')
  request(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    return this.svc.getRequest(ctx, id);
  }

  @Authenticated()
  @Post('requests/:id/consult')
  @HttpCode(200)
  consult(@Auth() ctx: AuthCtx, @Param('id') id: string, @Body() body: any) {
    return this.svc.consult(ctx, id, body ?? {});
  }

  @RequirePermission('dept.advise')
  @Post('requests/:id/advice')
  @HttpCode(200)
  advise(@Auth() ctx: AuthCtx, @Param('id') id: string, @Body() body: any) {
    return this.svc.advise(ctx, id, body ?? {});
  }

  @Authenticated()
  @Post('requests/:id/clarify')
  @HttpCode(200)
  clarify(@Auth() ctx: AuthCtx, @Param('id') id: string, @Body() body: any) {
    return this.svc.clarify(ctx, id, body ?? {});
  }
}
