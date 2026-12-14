import { SetMetadata } from '@nestjs/common';
import { Permission, Role } from '@bunyan/metamodel';

export interface AuthCtx {
  orgId: string;
  userId: string;
  username: string;
  name: string;
  role: Role;
  sessionId?: string;
  tokenId?: string;
  /** API tokens may be limited to read-only access. */
  scope: 'read' | 'write';
  ip?: string;
  userAgent?: string;
}

/** Minimal actor description used for audit entries. */
export interface Actor {
  orgId: string;
  userId?: string | null;
  name?: string | null;
  ip?: string | null;
}

export const IS_PUBLIC = 'bunyan:public';
export const PERMISSION_KEY = 'bunyan:permission';
export const RATE_LIMIT_KEY = 'bunyan:ratelimit';

/** Route that does not need a session (login, SSO callbacks, health). */
export const Public = () => SetMetadata(IS_PUBLIC, true);
/** Route that needs a given permission (checked against the role of the caller). */
export const RequirePermission = (p: Permission) => SetMetadata(PERMISSION_KEY, p);
/** Route that only needs a valid session (any role). */
export const Authenticated = () => SetMetadata(PERMISSION_KEY, '*');
/** Stricter named rate-limit bucket (requests per minute) for sensitive routes. */
export const RateLimit = (bucket: 'login' | 'sensitive') => SetMetadata(RATE_LIMIT_KEY, bucket);

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthCtx;
    }
  }
}
