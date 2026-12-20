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
 * doesn't hold usable tokens. Sign-out on this instance removes the entry at once.
 */
@Injectable()
export class SessionCache {
  private readonly entries = new Map<string, Entry>();

  constructor(private readonly clock: Clock) {}

  get(token: string): ValidatedSession | undefined {
    const key = keyOf(token);
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (entry.cachedUntil <= this.clock.now().getTime()) {
      this.entries.delete(key);
      return undefined;
    }
    return entry.session;
  }

  set(token: string, session: ValidatedSession): void {
    if (this.entries.size >= MAX_ENTRIES) {
      // Maps keep insertion order: drop the oldest entry.
      const oldest = this.entries.keys().next().value;
      if (oldest !== undefined) this.entries.delete(oldest);
    }
    this.entries.set(keyOf(token), {
      session,
      cachedUntil: this.clock.now().getTime() + SESSION_CACHE_TTL_MS,
    });
  }

  delete(token: string): void {
    this.entries.delete(keyOf(token));
  }

  get size(): number {
    return this.entries.size;
  }
}

function keyOf(token: string): string {
  return createHash('sha256').update(token).digest('base64url');
}
