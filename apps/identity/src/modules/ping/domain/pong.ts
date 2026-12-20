/** Identity's answer to a ping: a message read from its database, and when it answered. */
export interface Pong {
  readonly message: string;
  readonly respondedAt: Date;
}
