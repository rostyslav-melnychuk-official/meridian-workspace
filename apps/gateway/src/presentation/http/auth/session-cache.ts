import { createHash } from 'node:crypto';
import { Clock } from '@meridian/service-kit';
import { Injectable } from '@nestjs/common';
import type { ValidatedSession } from '../../../infrastructure/identity/identity.client.js';

/** How long a validated session is trusted without asking identity again (ADR-008). */
export const SESSION_CACHE_TTL_MS = 30_000;
const MAX_ENTRIES = 10_000;

interface Entry {
  session: ValidatedSession;
  cachedUntil: number;
}

/**
 * Validated sessions, in memory, for ~30 s. Keyed by the sha256 of the token, so a heap dump
 * doesn't hold usable tokens. Sign-out on this instance removes the entry at once, and so does a
 * grant or revoke for that user (`deleteUser`), so permission changes apply on their next request.
 */
@Injectable()
export class SessionCache {
  private readonly entries = new Map<string, Entry>();
  /** userId → keys of that user's entries, kept in step with `entries`. */
  private readonly keysByUser = new Map<string, Set<string>>();

  constructor(private readonly clock: Clock) {}

  get(token: string): ValidatedSession | undefined {
    const key = keyOf(token);
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (entry.cachedUntil <= this.clock.now().getTime()) {
      this.remove(key);
      return undefined;
    }
    return entry.session;
  }

  set(token: string, session: ValidatedSession): void {
    if (this.entries.size >= MAX_ENTRIES) {
      // Maps keep insertion order: drop the oldest entry.
      const oldest = this.entries.keys().next().value;
      if (oldest !== undefined) this.remove(oldest);
    }
    const key = keyOf(token);
    this.remove(key);
    this.entries.set(key, {
      session,
      cachedUntil: this.clock.now().getTime() + SESSION_CACHE_TTL_MS,
    });
    const userId = session.user.id;
    const keys = this.keysByUser.get(userId) ?? new Set<string>();
    keys.add(key);
    this.keysByUser.set(userId, keys);
  }

  delete(token: string): void {
    this.remove(keyOf(token));
  }

  /** Forgets every cached session of `userId`: their next request asks identity again. */
  deleteUser(userId: string): void {
    for (const key of this.keysByUser.get(userId) ?? []) this.entries.delete(key);
    this.keysByUser.delete(userId);
  }

  /** Users with cached sessions; for tests of the index's bound. */
  get indexedUsers(): number {
    return this.keysByUser.size;
  }

  private remove(key: string): void {
    const entry = this.entries.get(key);
    if (!entry) return;
    this.entries.delete(key);
    const keys = this.keysByUser.get(entry.session.user.id);
    keys?.delete(key);
    if (keys?.size === 0) this.keysByUser.delete(entry.session.user.id);
  }

  get size(): number {
    return this.entries.size;
  }
}

function keyOf(token: string): string {
  return createHash('sha256').update(token).digest('base64url');
}
