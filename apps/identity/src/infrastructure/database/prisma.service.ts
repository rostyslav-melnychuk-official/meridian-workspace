import { Inject, Injectable, type OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../generated/prisma/client.js';

export interface DatabaseModuleOptions {
  url: string;
}

export const DATABASE_OPTIONS = Symbol('DATABASE_OPTIONS');

/**
 * identity's Prisma client over node-postgres, so queries are traced by the pg instrumentation.
 * Only infrastructure imports it; Prisma models never leave the repository adapters.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor(@Inject(DATABASE_OPTIONS) options: DatabaseModuleOptions) {
    super({ adapter: new PrismaPg({ connectionString: options.url }) });
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
