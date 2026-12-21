import { DomainError } from '@meridian/service-kit';

/** No such sheet, or the actor doesn't see it: the two look the same (character-sheets spec). */
export class SheetNotFoundError extends DomainError {
  constructor() {
    super('not_found', 'SHEET_NOT_FOUND', 'There is no such sheet.');
  }
}

/**
 * The campaign doesn't exist or the actor isn't a member. Same code as the campaigns module's
 * error: to the caller it is the same answer (ADR-020).
 */
export class SheetCampaignNotFoundError extends DomainError {
  constructor() {
    super('not_found', 'CAMPAIGN_NOT_FOUND', 'There is no such campaign.');
  }
}

/** Only the campaign's GM may do this (assign, archive, restore, delete). */
export class SheetGmRequiredError extends DomainError {
  constructor() {
    super('forbidden', 'CAMPAIGN_GM_REQUIRED', "Only the campaign's GM can do this.");
  }
}

/** The player would have a second active sheet in the campaign. */
export class ActiveSheetExistsError extends DomainError {
  constructor() {
    super('conflict', 'ACTIVE_SHEET_EXISTS', 'This player already has an active sheet here.');
  }
}

/** Sheets are assigned only to current players of their campaign (not the GM, not outsiders). */
export class NotAPlayerError extends DomainError {
  constructor() {
    super('precondition', 'NOT_A_PLAYER', "That user isn't a player of this campaign.");
  }
}

/** Archived sheets are read-only until the GM restores them. */
export class SheetArchivedError extends DomainError {
  constructor() {
    super('precondition', 'SHEET_ARCHIVED', 'This sheet is archived.');
  }
}

/** Someone saved the sheet since the version this edit started from. */
export class SheetVersionConflictError extends DomainError {
  constructor() {
    super('conflict', 'SHEET_VERSION_CONFLICT', 'Someone else changed this sheet. Reload it.');
  }
}

/** Sheet content that breaks the rules; the message lists `field: reason` pairs. */
export class InvalidSheetContentError extends DomainError {
  constructor(readonly problems: readonly string[]) {
    super('invalid', 'VALIDATION_FAILED', problems.join('; '));
  }
}
