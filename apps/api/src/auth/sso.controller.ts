import { Body, Controller, Get, Header, Param, Post, Put, Query } from '@nestjs/common';
import { AuthCtx, Public, RateLimit, RequirePermission } from '../common/auth-context';
import { Auth, Client } from '../common/decorators';
import { ClientInfo } from './auth.service';
import { SsoService } from './sso.service';

@Controller()
export class SsoController {
  constructor(private readonly sso: SsoService) {}

  @RequirePermission('sso.manage')
  @Get('admin/sso')
  settings(@Auth() ctx: AuthCtx) {
    return this.sso.getSettings(ctx);
  }

  @RequirePermission('sso.manage')
  @Put('admin/sso/:kind')
  save(@Auth() ctx: AuthCtx, @Param('kind') kind: string, @Body() body: any) {
    return this.sso.saveSettings(ctx, kind, body);
  }

  @Public()
  @Get('auth/sso/providers')
  providers(@Query('org') org: string) {
    return this.sso.publicProviders(org);
  }

  @Public()
  @RateLimit('login')
  @Get('auth/oidc/start')
  oidcStart(@Query('org') org: string) {
    return this.sso.oidcStart(org);
  }

  @Public()
  @RateLimit('login')
  @Post('auth/oidc/callback')
  oidcCallback(@Body() body: { org?: string; code?: string; state?: string }, @Client() client: ClientInfo) {
    return this.sso.oidcCallback(body?.org as string, body?.code as string, body?.state as string, client);
  }

  @Public()
  @Get('auth/saml/metadata')
  @Header('content-type', 'application/xml')
  samlMetadata(@Query('org') org: string) {
    return this.sso.samlMetadata(org);
  }

  @Public()
  @RateLimit('login')
  @Get('auth/saml/start')
  samlStart(@Query('org') org: string) {
    return this.sso.samlStart(org);
  }

  @Public()
  @RateLimit('login')
  @Post('auth/saml/acs')
  samlAcs(@Body() body: { org?: string; SAMLResponse?: string }, @Client() client: ClientInfo) {
    return this.sso.samlAcs(body?.org as string, body?.SAMLResponse as string, client);
  }
}
