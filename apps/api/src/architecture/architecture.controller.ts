import { Controller, Get, Param } from '@nestjs/common';
import { AuthCtx, RequirePermission } from '../common/auth-context';
import { Auth } from '../common/decorators';
import { ArchitectureService } from './architecture.service';

@Controller()
export class ArchitectureController {
  constructor(private readonly arch: ArchitectureService) {}

  @RequirePermission('repo.read')
  @Get('architecture/views')
  views(@Auth() ctx: AuthCtx) {
    return this.arch.views(ctx);
  }

  @RequirePermission('repo.read')
  @Get('architecture/views/:key')
  view(@Auth() ctx: AuthCtx, @Param('key') key: string) {
    return this.arch.view(ctx, key);
  }

  @RequirePermission('repo.read')
  @Get('architecture/roadmap')
  roadmap(@Auth() ctx: AuthCtx) {
    return this.arch.roadmap(ctx);
  }
}
