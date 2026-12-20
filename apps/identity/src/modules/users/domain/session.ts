const DAY_MS = 24 * 60 * 60 * 1000;

/** A session stays valid this long after its last use (authentication spec: Session lifetime). */
export const SESSION_TTL_MS = 30 * DAY_MS;

/** Extending a session writes to the database at most this often. */
export const SESSION_EXTEND_INTERVAL_MS = 60 * 60 * 1000;

export interface SessionProps {
  readonly id: string;
  readonly userId: string;
  /** sha256 of the token in the cookie. The token itself is never stored. */
  readonly tokenHash: string;
  readonly expiresAt: Date;
  readonly lastUsedAt: Date;
}

/** A signed-in browser. Sliding expiry: every use pushes the end 30 days out. */
export class Session {
  private constructor(private readonly props: SessionProps) {}

  static start(id: string, userId: string, tokenHash: string, now: Date): Session {
    return new Session({
      id,
      userId,
      tokenHash,
      lastUsedAt: now,
      expiresAt: new Date(now.getTime() + SESSION_TTL_MS),
    });
  }

  static restore(props: SessionProps): Session {
    return new Session(props);
  }

  isExpired(now: Date): boolean {
    return now.getTime() >= this.props.expiresAt.getTime();
  }

  /** True when the last extension is old enough to be worth a write. */
  shouldExtend(now: Date): boolean {
    return now.getTime() - this.props.lastUsedAt.getTime() >= SESSION_EXTEND_INTERVAL_MS;
  }

  /** Used now: valid for another 30 days. */
  extended(now: Date): Session {
    return new Session({
      ...this.props,
      lastUsedAt: now,
      expiresAt: new Date(now.getTime() + SESSION_TTL_MS),
    });
  }

  get id(): string {
    return this.props.id;
  }
  get userId(): string {
    return this.props.userId;
  }
  get tokenHash(): string {
    return this.props.tokenHash;
  }
  get expiresAt(): Date {
    return this.props.expiresAt;
  }
  get lastUsedAt(): Date {
    return this.props.lastUsedAt;
  }

  toProps(): SessionProps {
    return { ...this.props };
  }
}
