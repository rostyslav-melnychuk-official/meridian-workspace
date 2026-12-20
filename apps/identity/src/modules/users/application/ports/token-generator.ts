/** Random secrets (session tokens, sign-in state, PKCE verifiers) and their stored form. */
export abstract class TokenGenerator {
  /** A new unguessable token, URL-safe. */
  abstract newToken(): string;

  /** The one-way form of a token that is stored and looked up (never the token itself). */
  abstract hash(token: string): string;
}
