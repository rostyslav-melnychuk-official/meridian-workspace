import { Injectable } from '@nestjs/common';
import { ReadinessCheck } from '@meridian/service-kit';
import { PrismaService } from './prisma.service.js';

/** `/readyz` is down until identity can query its database. */
@Injectable()
export class PostgresReadinessCheck extends ReadinessCheck {
  readonly name = 'postgres';

  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async check(): Promise<void> {
    await this.prisma.$queryRaw`SELECT 1`;
  }
}
