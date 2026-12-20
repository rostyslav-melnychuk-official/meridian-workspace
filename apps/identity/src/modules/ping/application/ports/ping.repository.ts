/** Where the ping message is stored. Walking skeleton only (identity's `ping` table). */
export abstract class PingRepository {
  /** The stored message, or null when there is none. */
  abstract findMessage(): Promise<string | null>;
}
