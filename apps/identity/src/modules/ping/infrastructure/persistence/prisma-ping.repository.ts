import { TransactionHost } from '@nestjs-cls/transactional';
import type { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import { Injectable } from '@nestjs/common';
import type { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { PingRepository } from '../../application/ports/ping.repository.js';

/** Asks Postgres itself for the message, so an answer proves identity reached its database. */
@Injectable()
export class PrismaPingRepository extends PingRepository {
  constructor(private readonly txHost: TransactionHost<TransactionalAdapterPrisma<PrismaService>>) {
    super();
  }

  async findMessage(): Promise<string | null> {
    const rows = await this.txHost.tx.$queryRaw<{ message: string }[]>`SELECT 'pong' AS message`;
    return rows[0]?.message ?? null;
  }
}
