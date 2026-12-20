/** What the identity provider says about the person who signed in (ID token claims). */
export interface GoogleProfile {
  /** Google's stable account id (`sub`). Never changes, unlike the email. */
  readonly subject: string;
  readonly email: string;
  readonly emailVerified: boolean;
  readonly displayName: string;
  readonly avatarUrl: string | null;
}
