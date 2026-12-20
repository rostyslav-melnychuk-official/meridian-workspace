import { TransactionHost } from '@nestjs-cls/transactional';
import type { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import { Injectable } from '@nestjs/common';
import type { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { SessionRepository } from '../../application/ports/session.repository.js';
import { SignInStore } from '../../application/ports/sign-in.store.js';
import { UserRepository } from '../../application/ports/user.repository.js';
import type { Session } from '../../domain/session.js';
import type { SignInAttempt } from '../../domain/sign-in-attempt.js';
import type { User } from '../../domain/user.js';
import { IdentityPersistenceMapper as M } from './identity.persistence-mapper.js';

@Injectable()
export class PrismaUserRepository extends UserRepository {
  constructor(private readonly txHost: TransactionHost<TransactionalAdapterPrisma<PrismaService>>) {
    super();
  }

  async findById(id: string): Promise<User | null> {
    const row = await this.txHost.tx.user.findUnique({ where: { id } });
    return row ? M.userToDomain(row) : null;
  }

  async findByGoogleSubject(subject: string): Promise<User | null> {
    const row = await this.txHost.tx.user.findUnique({ where: { googleSubject: subject } });
    return row ? M.userToDomain(row) : null;
  }
}

@Injectable()
export class PrismaSessionRepository extends SessionRepository {
  constructor(private readonly txHost: TransactionHost<TransactionalAdapterPrisma<PrismaService>>) {
    super();
  }

  async findByTokenHash(tokenHash: string): Promise<Session | null> {
    const row = await this.txHost.tx.session.findUnique({ where: { tokenHash } });
    return row ? M.sessionToDomain(row) : null;
  }

  async save(session: Session): Promise<void> {
    const { id, expiresAt, lastUsedAt } = M.sessionToRow(session);
    await this.txHost.tx.session.update({ where: { id }, data: { expiresAt, lastUsedAt } });
  }

  async deleteByTokenHash(tokenHash: string): Promise<void> {
    await this.txHost.tx.session.deleteMany({ where: { tokenHash } });
  }
}

@Injectable()
export class PrismaSignInStore extends SignInStore {
  constructor(private readonly txHost: TransactionHost<TransactionalAdapterPrisma<PrismaService>>) {
    super();
  }

  async saveAttempt(attempt: SignInAttempt): Promise<void> {
    await this.txHost.tx.signInAttempt.create({ data: { ...attempt } });
  }

  async takeAttempt(state: string): Promise<SignInAttempt | null> {
    // DELETE … RETURNING in one statement: two callbacks racing with the same state can't both
    // get the attempt.
    const rows = await this.txHost.tx.$queryRaw<
      { state: string; codeVerifier: string; returnTo: string; expiresAt: Date }[]
    >`DELETE FROM "sign_in_attempt" WHERE "state" = ${state}
      RETURNING "state", "code_verifier" AS "codeVerifier", "return_to" AS "returnTo",
        "expires_at" AS "expiresAt"`;
    return rows[0] ?? null;
  }

  async deleteExpiredAttempts(now: Date): Promise<void> {
    await this.txHost.tx.signInAttempt.deleteMany({ where: { expiresAt: { lte: now } } });
  }

  async completeSignIn(user: User, session: Session, now: Date): Promise<void> {
    const userRow = M.userToRow(user);
    await this.txHost.withTransaction(async () => {
      const tx = this.txHost.tx;
      await tx.user.upsert({ where: { id: userRow.id }, create: userRow, update: userRow });
      await tx.session.deleteMany({ where: { userId: userRow.id, expiresAt: { lte: now } } });
      await tx.session.create({ data: M.sessionToRow(session) });
    });
  }
}
