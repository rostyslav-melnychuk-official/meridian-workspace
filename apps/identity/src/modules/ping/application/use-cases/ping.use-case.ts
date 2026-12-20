import { Injectable, Logger } from '@nestjs/common';
import { Clock } from '@meridian/service-kit';
import type { Pong } from '../../domain/pong.js';
import { PingRepository } from '../ports/ping.repository.js';

/** Answers a ping with the message from identity's database. Needs no actor. */
@Injectable()
export class PingUseCase {
  private readonly logger = new Logger(PingUseCase.name);

  constructor(
    private readonly pings: PingRepository,
    private readonly clock: Clock,
  ) {}

  async execute(): Promise<Pong> {
    const message = await this.pings.findMessage();
    if (message === null) {
      // The database answered without a row: not something a healthy Postgres does.
      throw new Error("identity's database returned no ping message");
    }
    this.logger.debug('ping answered');
    return { message, respondedAt: this.clock.now() };
  }
}
