import { IdGenerator } from '../ids/id-generator.js';

/**
 * Predictable ids for assertions: valid UUID-shaped strings ending in a counter
 * (`00000000-0000-7000-8000-000000000001`, `…002`), so they pass `z.uuid()` checks.
 */
export class SequentialIdGenerator extends IdGenerator {
  private counter = 0;

  next(): string {
    this.counter += 1;
    return `00000000-0000-7000-8000-${this.counter.toString().padStart(12, '0')}`;
  }
}
