import type { Permission } from '@meridian/permissions';
import {
  Injectable,
  SetMetadata,
  type CanActivate,
  type CustomDecorator,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ProblemException } from '../problem-details.js';
import { REQUEST_SESSION, type RequestWithSession } from './actor.js';

const REQUIRED_PERMISSION = 'meridian:required-permission';

/**
 * Refuses early, with 403 `PERMISSION_REQUIRED`, a request whose user lacks `permission`
 * (ADR-019). Only a shortcut: the service that owns the data checks again.
 */
export function RequirePermission(permission: Permission): CustomDecorator {
  return SetMetadata(REQUIRED_PERMISSION, permission);
}

/** Global guard behind `@RequirePermission`. Runs after SessionGuard, which attached the actor. */
@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') return true;
    const permission = this.reflector.getAllAndOverride<Permission | undefined>(
      REQUIRED_PERMISSION,
      [context.getHandler(), context.getClass()],
    );
    if (!permission) return true;
    const session = context.switchToHttp().getRequest<RequestWithSession>()[REQUEST_SESSION];
    if (!session?.actor.can(permission)) {
      throw new ProblemException(
        403,
        'PERMISSION_REQUIRED',
        `This needs the ${permission} permission.`,
      );
    }
    return true;
  }
}
