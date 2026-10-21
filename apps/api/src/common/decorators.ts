import { ExecutionContext, createParamDecorator } from '@nestjs/common';
import { AuthCtx } from './auth-context';

/** The authenticated caller (set by the global guard). */
export const Auth = createParamDecorator((_data: unknown, ctx: ExecutionContext): AuthCtx => {
  return ctx.switchToHttp().getRequest().auth;
});

/** Client address and browser, for sessions and audit entries. */
export const Client = createParamDecorator((_data: unknown, ctx: ExecutionContext) => {
  const req = ctx.switchToHttp().getRequest();
  return { ip: req.ip as string | undefined, userAgent: req.headers['user-agent'] as string | undefined };
});
