import { Module } from '@nestjs/common';
import { AuthController } from './presentation/http/auth.controller.js';

/** /api/auth/* and /api/me (authentication spec). */
@Module({ controllers: [AuthController] })
export class AuthModule {}
