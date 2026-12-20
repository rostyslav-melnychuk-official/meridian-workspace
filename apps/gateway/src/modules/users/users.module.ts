import { Module } from '@nestjs/common';
import { UsersController } from './presentation/http/users.controller.js';

/** /api/users: users and their permissions, for holders of identity.permission.manage. */
@Module({ controllers: [UsersController] })
export class UsersModule {}
