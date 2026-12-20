import type {
  Session as SessionRow,
  User as UserRow,
} from '../../../../generated/prisma/client.js';
import { Session } from '../../domain/session.js';
import { User } from '../../domain/user.js';

/** Rows ↔ domain objects. Prisma types never leave infrastructure/persistence. */
export const IdentityPersistenceMapper = {
  userToDomain(row: UserRow): User {
    return User.restore({
      id: row.id,
      googleSubject: row.googleSubject,
      email: row.email,
      displayName: row.displayName,
      avatarUrl: row.avatarUrl,
      lastSignedInAt: row.lastSignedInAt,
    });
  },

  userToRow(user: User) {
    const p = user.toProps();
    return {
      id: p.id,
      googleSubject: p.googleSubject,
      email: p.email,
      displayName: p.displayName,
      avatarUrl: p.avatarUrl,
      lastSignedInAt: p.lastSignedInAt,
    };
  },

  sessionToDomain(row: SessionRow): Session {
    return Session.restore({
      id: row.id,
      userId: row.userId,
      tokenHash: row.tokenHash,
      expiresAt: row.expiresAt,
      lastUsedAt: row.lastUsedAt,
    });
  },

  sessionToRow(session: Session) {
    return session.toProps();
  },
};
