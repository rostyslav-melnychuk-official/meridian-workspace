/** Makes invite codes: unguessable (at least 128 bits) and URL-safe. */
export abstract class InviteCodeGenerator {
  abstract next(): string;
}
