import { InviteCodeGenerator } from '../invite-code.generator.js';

/** Predictable invite codes for tests: invite-1, invite-2, … */
export class SequentialInviteCodeGenerator extends InviteCodeGenerator {
  private counter = 0;

  next(): string {
    this.counter += 1;
    return `invite-${this.counter.toString()}`;
  }
}
