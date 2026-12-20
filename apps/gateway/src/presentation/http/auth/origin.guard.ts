import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { GatewayConfig } from '../../../config/gateway.config.js';
import { ProblemException } from '../problem-details.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF guard (ADR-008): a POST, PUT, PATCH or DELETE under /api must carry an Origin header equal
 * to the app's public origin. SameSite=Lax already keeps the cookie off cross-site POSTs; this is
 * the second lock. Runs before SessionGuard, so it also covers public routes such as logout.
 */
@Injectable()
export class OriginGuard implements CanActivate {
  constructor(private readonly config: GatewayConfig) {}

  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') return true;
    const req = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(req.method) || !req.path.startsWith('/api/')) return true;
    if (req.headers.origin === this.config.publicOrigin) return true;
    throw new ProblemException(
      403,
      'ORIGIN_NOT_ALLOWED',
      'This request must come from the Meridian app.',
    );
  }
}
