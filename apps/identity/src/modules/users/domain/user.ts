import type { GoogleProfile } from './google-profile.js';

export interface UserProps {
  readonly id: string;
  readonly googleSubject: string;
  readonly email: string;
  readonly displayName: string;
  readonly avatarUrl: string | null;
  readonly lastSignedInAt: Date;
}

/**
 * A Meridian account. Created on the first sign-in with a Google account and keyed by that
 * account's subject, so an email change at Google keeps the same account.
 */
export class User {
  private constructor(private readonly props: UserProps) {}

  /** The account a Google account gets on its first sign-in. */
  static register(id: string, profile: GoogleProfile, now: Date): User {
    return new User({
      id,
      googleSubject: profile.subject,
      email: profile.email,
      displayName: profile.displayName,
      avatarUrl: profile.avatarUrl,
      lastSignedInAt: now,
    });
  }

  static restore(props: UserProps): User {
    return new User(props);
  }

  /** A later sign-in: same account, profile refreshed from Google. */
  signedIn(profile: GoogleProfile, now: Date): User {
    return new User({
      ...this.props,
      email: profile.email,
      displayName: profile.displayName,
      avatarUrl: profile.avatarUrl,
      lastSignedInAt: now,
    });
  }

  get id(): string {
    return this.props.id;
  }
  get googleSubject(): string {
    return this.props.googleSubject;
  }
  get email(): string {
    return this.props.email;
  }
  get displayName(): string {
    return this.props.displayName;
  }
  get avatarUrl(): string | null {
    return this.props.avatarUrl;
  }
  get lastSignedInAt(): Date {
    return this.props.lastSignedInAt;
  }

  toProps(): UserProps {
    return { ...this.props };
  }
}
