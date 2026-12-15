import { Controller, Get } from '@nestjs/common';
import { AuthCtx, RequirePermission } from '../common/auth-context';
import { Auth } from '../common/decorators';
import { KpisService } from './kpis.service';

@Controller()
export class KpisController {
  constructor(private readonly kpis: KpisService) {}

  @RequirePermission('repo.read')
  @Get('kpis')
  list(@Auth() ctx: AuthCtx) {
    return this.kpis.list(ctx);
  }
}
