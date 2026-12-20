/** Where the ping message comes from: identity's database (walking skeleton). */
export abstract class PingRepository {
  /** The stored message, or null when there is none. */
  abstract findMessage(): Promise<string | null>;
}
