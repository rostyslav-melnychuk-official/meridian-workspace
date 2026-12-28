import { InvalidSheetContentError } from './errors.js';
import { codePoints, SHEET_LIMITS } from './sheet-content.js';

/**
 * One change of a sheet's power reserve (character-sheets spec "Power reserve changes are
 * recorded"): made only by `Sheet.changePowerReserve` and stored together with the sheet.
 */
export interface PowerReserveChange {
  readonly id: string;
  readonly sheetId: string;
  /** The version this change gave the sheet: a strict order, whatever the timestamps. */
  readonly sheetVersion: number;
  readonly fromLevel: number;
  readonly toLevel: number;
  /** What the player or the GM wrote, trimmed; empty when they gave none. Never log it. */
  readonly reason: string;
  /** identity user id. */
  readonly changedBy: string;
  readonly createdAt: Date;
}

/** A reason as stored: trimmed, any language; throws when it is too long. */
export function checkedReason(reason: string): string {
  const trimmed = reason.trim();
  if (codePoints(trimmed) > SHEET_LIMITS.reasonMax) {
    throw new InvalidSheetContentError(['reason: too long']);
  }
  return trimmed;
}
