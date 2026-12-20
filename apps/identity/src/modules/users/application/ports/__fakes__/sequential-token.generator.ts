import { TokenGenerator } from '../token-generator.js';

/** Predictable tokens (`token-1`, `token-2`…) with a readable "hash". */
export class SequentialTokenGenerator extends TokenGenerator {
  private counter = 0;

  newToken(): string {
    this.counter += 1;
    return `token-${this.counter}`;
  }

  hash(token: string): string {
    return `hash(${token})`;
  }
}
