import { TransactionHost } from '@nestjs-cls/transactional';
import type { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import type { Permission } from '@meridian/permissions';
import { Injectable } from '@nestjs/common';
import type { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { PermissionGrantRepository } from '../../application/ports/permission-grant.repository.js';
import { SessionRepository } from '../../application/ports/session.repository.js';
import { SignInStore } from '../../application/ports/sign-in.store.js';
import { UserRepository } from '../../application/ports/user.repository.js';
import { UserAlreadyRegisteredError } from '../../domain/errors.js';
import type { PermissionGrant } from '../../domain/permission-grant.js';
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

  async findByEmail(email: string): Promise<User | null> {
    const row = await this.txHost.tx.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
      orderBy: [{ lastSignedInAt: 'desc' }, { id: 'asc' }],
    });
    return row ? M.userToDomain(row) : null;
  }

  async list(): Promise<User[]> {
    const rows = await this.txHost.tx.user.findMany();
    // Sorted here, not in SQL, so the order follows the same locale rules as the fakes (Cyrillic
    // and Latin names together) whatever the database collation.
    return rows
      .map((row) => M.userToDomain(row))
      .sort((a, b) => a.displayName.localeCompare(b.displayName) || a.id.localeCompare(b.id));
  }

  async findByIds(ids: readonly string[]): Promise<User[]> {
    if (ids.length === 0) return [];
    const rows = await this.txHost.tx.user.findMany({ where: { id: { in: [...new Set(ids)] } } });
    return rows.map((row) => M.userToDomain(row));
  }
}

@Injectable()
export class PrismaPermissionGrantRepository extends PermissionGrantRepository {
  constructor(private readonly txHost: TransactionHost<TransactionalAdapterPrisma<PrismaService>>) {
    super();
  }

  async listForUser(userId: string): Promise<PermissionGrant[]> {
    return M.grantsToDomain(await this.txHost.tx.userPermission.findMany({ where: { userId } }));
  }

  async listForUsers(userIds: readonly string[]): Promise<Map<string, PermissionGrant[]>> {
    const byUser = new Map(userIds.map((id): [string, PermissionGrant[]] => [id, []]));
    const rows = await this.txHost.tx.userPermission.findMany({
      where: { userId: { in: [...userIds] } },
    });
    for (const grant of M.grantsToDomain(rows)) byUser.get(grant.userId)?.push(grant);
    return byUser;
  }

  async add(grants: readonly PermissionGrant[]): Promise<void> {
    if (grants.length === 0) return;
    // ON CONFLICT DO NOTHING: an existing grant keeps its granter and time.
    await this.txHost.tx.userPermission.createMany({
      data: grants.map((g) => M.grantToRow(g)),
      skipDuplicates: true,
    });
  }

  async remove(userId: string, permission: Permission): Promise<void> {
    await this.txHost.tx.userPermission.deleteMany({ where: { userId, permission } });
  }

  async removeFromAllExcept(permission: Permission, keepUserId: string | null): Promise<number> {
    const { count } = await this.txHost.tx.userPermission.deleteMany({
      where: keepUserId ? { permission, userId: { not: keepUserId } } : { permission },
    });
    return count;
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

  async completeSignIn(
    user: User,
    session: Session,
    now: Date,
    grants: readonly PermissionGrant[] = [],
  ): Promise<void> {
    const userRow = M.userToRow(user);
    try {
      await this.writeSignIn(userRow, session, now, grants);
    } catch (err) {
      if (isGoogleSubjectClash(err)) throw new UserAlreadyRegisteredError();
      throw err;
    }
  }

  private async writeSignIn(
    userRow: ReturnType<typeof M.userToRow>,
    session: Session,
    now: Date,
    grants: readonly PermissionGrant[],
  ): Promise<void> {
    await this.txHost.withTransaction(async () => {
      const tx = this.txHost.tx;
      await tx.user.upsert({ where: { id: userRow.id }, create: userRow, update: userRow });
      await tx.session.deleteMany({ where: { userId: userRow.id, expiresAt: { lte: now } } });
      await tx.session.create({ data: M.sessionToRow(session) });
      if (grants.length > 0) {
        await tx.userPermission.createMany({
          data: grants.map((g) => M.grantToRow(g)),
          skipDuplicates: true,
        });
      }
    });
  }
}

/** A unique violation (P2002) on `user.google_subject`: the account was registered meanwhile. */
function isGoogleSubjectClash(err: unknown): boolean {
  if (typeof err !== 'object' || err === null || !('code' in err) || err.code !== 'P2002') {
    return false;
  }
  const meta = 'meta' in err ? JSON.stringify(err.meta) : '';
  const message = err instanceof Error ? err.message : '';
  return /google_?subject/i.test(meta + message);
}
