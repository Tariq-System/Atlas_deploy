import { Controller, Get, Query } from '@nestjs/common';
import { AuthCtx, Authenticated } from '../common/auth-context';
import { Auth } from '../common/decorators';
import { DashboardService } from './dashboard.service';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly svc: DashboardService) {}

  /** The dashboard of the advisory office. The service checks that the caller advises departments (or manages them). */
  @Authenticated()
  @Get('ea')
  ea(@Auth() ctx: AuthCtx, @Query('days') days?: string) {
    return this.svc.ea(ctx, days);
  }
}
