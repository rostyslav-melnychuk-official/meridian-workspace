import { describe, expect, it } from 'vitest';
import type { PingRepository } from '../ping.repository.js';

/**
 * Behaviour every PingRepository has, run against the in-memory fake and the Prisma adapter
 * (backend-testing), so the fake stays honest. `make` returns a repository holding the row the
 * first migration seeds.
 */
export function pingRepositoryContract(make: () => Promise<PingRepository> | PingRepository): void {
  describe('PingRepository contract', () => {
    it('returns the seeded message', async () => {
      const repo = await make();

      await expect(repo.findMessage()).resolves.toBe('pong');
    });
  });
}
