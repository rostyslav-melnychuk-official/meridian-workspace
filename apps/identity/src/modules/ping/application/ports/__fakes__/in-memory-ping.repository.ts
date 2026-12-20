import { PingRepository } from '../ping.repository.js';

export class InMemoryPingRepository extends PingRepository {
  constructor(private message: string | null = 'pong') {
    super();
  }

  findMessage(): Promise<string | null> {
    return Promise.resolve(this.message);
  }

  /** Test setup: what the "database" holds. */
  setMessage(message: string | null): void {
    this.message = message;
  }
}
