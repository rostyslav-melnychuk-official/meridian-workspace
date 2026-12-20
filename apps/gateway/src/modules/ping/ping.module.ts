import { Module } from '@nestjs/common';
import { PingController } from './presentation/http/ping.controller.js';

/** GET /api/ping (walking skeleton). */
@Module({ controllers: [PingController] })
export class PingModule {}
