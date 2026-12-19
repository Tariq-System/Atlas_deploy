import { Controller, Get } from '@nestjs/common';
import { AuthCtx, Authenticated } from '../common/auth-context';
import { Auth } from '../common/decorators';
import { MetaService } from './meta.service';

@Controller()
export class MetaController {
  constructor(private readonly meta: MetaService) {}

  /** Versions of the platform and of its database, and a fingerprint of the content: shown in the footer to see that two copies are the same. */
  @Authenticated()
  @Get('meta/version')
  version(@Auth() ctx: AuthCtx) {
    return this.meta.version(ctx);
  }
}
