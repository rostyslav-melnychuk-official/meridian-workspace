import { Clock } from '../time/clock.js';

/** A clock that only moves when the test moves it. */
export class FixedClock extends Clock {
  private current: Date;

  constructor(at: Date | string = '2026-01-01T00:00:00.000Z') {
    super();
    this.current = new Date(at);
  }

  now(): Date {
    return new Date(this.current);
  }

  set(at: Date | string): void {
    this.current = new Date(at);
  }

  advance(ms: number): void {
    this.current = new Date(this.current.getTime() + ms);
  }
}
