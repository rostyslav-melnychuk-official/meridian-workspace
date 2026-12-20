import { Actor, Clock } from '@meridian/service-kit';
import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { GatewayConfig } from '../../../config/gateway.config.js';
import { IdentityClient } from '../../../infrastructure/identity/identity.client.js';
import { ProblemException } from '../problem-details.js';
import { REQUEST_SESSION, type RequestWithSession } from './actor.js';
import { IS_PUBLIC } from './public.decorator.js';
import { SessionCache } from './session-cache.js';
import { readCookie, SESSION_COOKIE, setSessionCookie } from './session-cookies.js';

/**
 * Every /api route needs a valid session unless it is @Public() (ADR-008). The session is
 * validated by identity and cached ~30 s; on each fresh validation the cookie's lifetime follows
 * the session's new expiry. The probes (/healthz, /readyz) live outside /api and are not checked.
 */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly identity: IdentityClient,
    private readonly cache: SessionCache,
    private readonly config: GatewayConfig,
    private readonly clock: Clock,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return true;
    const req = context.switchToHttp().getRequest<Request & RequestWithSession>();
    if (!req.path.startsWith('/api/')) return true;
    if (
      this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
        context.getHandler(),
        context.getClass(),
      ])
    ) {
      return true;
    }

    const token = readCookie(req, SESSION_COOKIE);
    if (!token) throw notAuthenticated();

    let session = this.cache.get(token);
    if (!session) {
      // NOT_AUTHENTICATED from identity becomes a 401 problem in ProblemDetailsFilter.
      session = await this.identity.validateSession(token);
      this.cache.set(token, session);
      setSessionCookie(
        context.switchToHttp().getResponse<Response>(),
        token,
        session.expiresAt,
        this.config.session.cookieSecure,
        this.clock.now(),
      );
    }
    req[REQUEST_SESSION] = {
      actor: new Actor(session.user.id, session.user.permissions),
      user: session.user,
    };
    return true;
  }
}

function notAuthenticated(): ProblemException {
  return new ProblemException(401, 'NOT_AUTHENTICATED', 'Sign in to continue.');
}
