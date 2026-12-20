/** What kind of failure a DomainError is. Transports map it to a status (backend-architecture §6). */
export type DomainErrorKind =
  'invalid' | 'unauthenticated' | 'forbidden' | 'not_found' | 'conflict' | 'precondition';

/**
 * Base of every error domain and application code throws on purpose. Subclass it per rule, with
 * a stable `code` such as `SHEET_NOT_FOUND`. Never throw transport exceptions from a use case.
 */
export class DomainError extends Error {
  constructor(
    readonly kind: DomainErrorKind,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = new.target.name;
  }
}
