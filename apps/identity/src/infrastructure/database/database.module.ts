import { ClsPluginTransactional } from '@nestjs-cls/transactional';
import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import { ConfigurableModuleBuilder, Global, Module } from '@nestjs/common';
import { ClsModule } from 'nestjs-cls';
import { PostgresReadinessCheck } from './postgres.readiness-check.js';
import { DATABASE_OPTIONS, PrismaService, type DatabaseModuleOptions } from './prisma.service.js';

const { ConfigurableModuleClass, MODULE_OPTIONS_TOKEN } =
  new ConfigurableModuleBuilder<DatabaseModuleOptions>()
    .setClassMethodName('forRoot')
    .setExtras({}, (definition) => ({
      ...definition,
      imports: [
        ...(definition.imports ?? []),
        // Repositories query through TransactionHost.tx, so they join an open transaction when
        // there is one (backend-persistence). The client comes from this global module.
        ClsModule.forRoot({
          global: true,
          plugins: [
            new ClsPluginTransactional({
              adapter: new TransactionalAdapterPrisma<PrismaService>({
                prismaInjectionToken: PrismaService,
                sqlFlavor: 'postgresql',
              }),
            }),
          ],
        }),
      ],
    }))
    .build();

/** identity's Postgres: the Prisma client, transactions, and a `/readyz` check (ADR-007). */
@Global()
@Module({
  providers: [
    { provide: DATABASE_OPTIONS, useExisting: MODULE_OPTIONS_TOKEN },
    PrismaService,
    PostgresReadinessCheck,
  ],
  exports: [PrismaService],
})
export class DatabaseModule extends ConfigurableModuleClass {}
