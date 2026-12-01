import { Body, Controller, Delete, Get, Param, Post, Put, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { AuthCtx, RateLimit, RequirePermission } from '../common/auth-context';
import { Auth } from '../common/decorators';
import { LicensesService } from './licenses.service';

@Controller()
export class LicensesController {
  constructor(private readonly licenses: LicensesService) {}

  @RequirePermission('repo.read')
  @Get('licenses')
  list(@Auth() ctx: AuthCtx, @Query('department') department?: string, @Query('filter') filter?: string) {
    return this.licenses.list(ctx, { department, filter });
  }

  @RequirePermission('repo.read')
  @Get('licenses/forecast')
  forecast(@Auth() ctx: AuthCtx, @Query('year') year?: string, @Query('from') from?: string, @Query('to') to?: string) {
    return year !== undefined || (from === undefined && to === undefined) ? this.licenses.forecast(ctx, year) : this.licenses.forecastPeriod(ctx, from, to);
  }

  @RequirePermission('repo.read')
  @Get('licenses/report')
  async report(@Auth() ctx: AuthCtx, @Res() res: Response, @Query('type') type?: string, @Query('from') from?: string, @Query('to') to?: string) {
    const out = await this.licenses.report(ctx, type, from, to);
    res.setHeader('content-type', 'text/csv; charset=utf-8');
    res.setHeader('content-disposition', `attachment; filename="${out.filename}"`);
    res.send(out.csv);
  }

  @RequirePermission('repo.read')
  @Post('licenses')
  create(@Auth() ctx: AuthCtx, @Body() body: any) {
    return this.licenses.create(ctx, body ?? {});
  }

  @RequirePermission('repo.read')
  @Put('licenses/:id')
  update(@Auth() ctx: AuthCtx, @Param('id') id: string, @Body() body: any) {
    return this.licenses.update(ctx, id, body ?? {});
  }

  @RequirePermission('repo.read')
  @Delete('licenses/:id')
  remove(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    return this.licenses.remove(ctx, id);
  }

  @RequirePermission('repo.read')
  @RateLimit('sensitive')
  @Get('licenses/:id/key')
  key(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    return this.licenses.revealKey(ctx, id);
  }
}
