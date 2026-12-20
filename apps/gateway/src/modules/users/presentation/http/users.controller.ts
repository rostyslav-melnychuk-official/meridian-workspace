import {
  ProblemSchema,
  UserListResponseSchema,
  UserPermissionParamsSchema,
} from '@meridian/api-schemas';
import { Controller, Delete, Get, HttpCode, Param, Put } from '@nestjs/common';
import { ApiResponse, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { IdentityClient } from '../../../../infrastructure/identity/identity.client.js';
import type { Actor } from '../../../../presentation/http/auth/actor.js';
import { CurrentActor } from '../../../../presentation/http/auth/current-session.decorator.js';
import { RequirePermission } from '../../../../presentation/http/auth/require-permission.js';
import { SessionCache } from '../../../../presentation/http/auth/session-cache.js';

class UserListResponseDto extends createZodDto(UserListResponseSchema) {}
class UserPermissionParamsDto extends createZodDto(UserPermissionParamsSchema) {}
class ProblemDto extends createZodDto(ProblemSchema) {}

/**
 * Users and their permissions (access-control spec). identity enforces the manage permission from
 * its own data; `@RequirePermission` here only refuses early.
 */
@ApiTags('users')
@Controller('users')
@RequirePermission('identity.permission.manage')
@ApiResponse({ status: 403, type: ProblemDto, description: 'PERMISSION_REQUIRED' })
export class UsersController {
  constructor(
    private readonly identity: IdentityClient,
    private readonly cache: SessionCache,
  ) {}

  /** Every user with their permissions, by display name. */
  @Get()
  @ZodResponse({ status: 200, type: UserListResponseDto, description: 'Every user' })
  async list(@CurrentActor() actor: Actor) {
    return { users: await this.identity.listUsers(actor) };
  }

  /** Grants a permission. Idempotent. */
  @Put(':userId/permissions/:permission')
  @HttpCode(204)
  @ApiResponse({ status: 204, description: 'Granted (or already held)' })
  @ApiResponse({
    status: 400,
    type: ProblemDto,
    description: 'UNKNOWN_PERMISSION or PERMISSION_NOT_GRANTABLE',
  })
  @ApiResponse({ status: 404, type: ProblemDto, description: 'USER_NOT_FOUND' })
  async grant(@CurrentActor() actor: Actor, @Param() params: UserPermissionParamsDto) {
    await this.identity.grantPermission(actor, params.userId, params.permission);
    // The change applies on the user's next request through this instance (design §8).
    this.cache.deleteUser(params.userId);
  }

  /** Revokes a permission. Idempotent. */
  @Delete(':userId/permissions/:permission')
  @HttpCode(204)
  @ApiResponse({ status: 204, description: 'Revoked (or not held)' })
  @ApiResponse({
    status: 400,
    type: ProblemDto,
    description: 'UNKNOWN_PERMISSION or PERMISSION_NOT_GRANTABLE',
  })
  @ApiResponse({ status: 404, type: ProblemDto, description: 'USER_NOT_FOUND' })
  async revoke(@CurrentActor() actor: Actor, @Param() params: UserPermissionParamsDto) {
    await this.identity.revokePermission(actor, params.userId, params.permission);
    this.cache.deleteUser(params.userId);
  }
}
