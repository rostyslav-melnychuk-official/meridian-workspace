import { FixedClock } from '@meridian/service-kit/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { InMemoryPingRepository } from '../ports/__fakes__/in-memory-ping.repository.js';
import { PingUseCase } from './ping.use-case.js';

describe('PingUseCase', () => {
  let pings: InMemoryPingRepository;
  let useCase: PingUseCase;

  beforeEach(() => {
    pings = new InMemoryPingRepository();
    useCase = new PingUseCase(pings, new FixedClock('2026-12-20T10:00:00.000Z'));
  });

  it('answers with the stored message and the current time', async () => {
    await expect(useCase.execute()).resolves.toEqual({
      message: 'pong',
      respondedAt: new Date('2026-12-20T10:00:00.000Z'),
    });
  });

  it('fails when the database holds no message', async () => {
    pings.setMessage(null);

    await expect(useCase.execute()).rejects.toThrow(/no ping message/);
  });
});
