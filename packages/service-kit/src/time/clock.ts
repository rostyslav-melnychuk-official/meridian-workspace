/** Port for the current time. Inject it instead of calling `new Date()`, so tests control time. */
export abstract class Clock {
  abstract now(): Date;
}

export class SystemClock extends Clock {
  now(): Date {
    return new Date();
  }
}
