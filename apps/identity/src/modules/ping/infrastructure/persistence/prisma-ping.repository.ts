import { TransactionHost } from '@nestjs-cls/transactional';
import type { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import { Injectable } from '@nestjs/common';
import type { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { PingRepository } from '../../application/ports/ping.repository.js';

/** The seeded row of the `ping` table (first migration). */
const PING_ID = 1;

@Injectable()
export class PrismaPingRepository extends PingRepository {
  constructor(private readonly txHost: TransactionHost<TransactionalAdapterPrisma<PrismaService>>) {
    super();
  }

  async findMessage(): Promise<string | null> {
    const row = await this.txHost.tx.ping.findUnique({ where: { id: PING_ID } });
    return row?.message ?? null;
  }
}
