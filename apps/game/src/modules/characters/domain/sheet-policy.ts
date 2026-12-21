import {
  SheetArchivedError,
  SheetCampaignNotFoundError,
  SheetGmRequiredError,
  SheetNotFoundError,
} from './errors.js';
import type { Sheet } from './sheet.js';

/** The actor's relationship to the sheet's campaign, from the campaigns module's facade. */
export type CampaignRole = 'gm' | 'player';

/**
 * What the actor may do with one sheet: `manage` (the campaign's GM: everything; edits only while
 * active), `edit` (the assigned player of an active sheet), `read` (the assigned player of an
 * archived sheet). Null: the actor doesn't see the sheet.
 */
export type SheetAccess = 'manage' | 'edit' | 'read';

/**
 * Who may do what with sheets (character-sheets spec, ADR-020). Decided only by the actor's
 * membership of the sheet's campaign and the sheet's assignee: no permission is involved, so the
 * admin gets no access to other people's sheets. "Not found" is decided before "GM required", so
 * an outsider learns nothing.
 */
export const SheetPolicy = {
  access(actorId: string, role: CampaignRole | null, sheet: Sheet): SheetAccess | null {
    if (role === 'gm') return 'manage';
    if (role === 'player' && sheet.assigneeId === actorId) return sheet.isActive ? 'edit' : 'read';
    return null;
  },

  /** Whether the actor sees the sheet; else SHEET_NOT_FOUND. */
  requireSee(actorId: string, role: CampaignRole | null, sheet: Sheet): SheetAccess {
    const access = SheetPolicy.access(actorId, role, sheet);
    if (access === null) throw new SheetNotFoundError();
    return access;
  },

  /** Editing content or the power reserve: the GM or the assigned player, active sheets only. */
  requireEdit(actorId: string, role: CampaignRole | null, sheet: Sheet): void {
    SheetPolicy.requireSee(actorId, role, sheet);
    if (!sheet.isActive) throw new SheetArchivedError();
  },

  /** Assigning, archiving, restoring and deleting: the GM only. */
  requireManage(actorId: string, role: CampaignRole | null, sheet: Sheet): void {
    if (SheetPolicy.requireSee(actorId, role, sheet) !== 'manage') throw new SheetGmRequiredError();
  },

  /**
   * Creating a sheet in a campaign: any member. Returns who it is assigned to: nobody for the GM,
   * the player themselves for a player.
   */
  assigneeOfNewSheet(actorId: string, role: CampaignRole | null): string | null {
    if (role === null) throw new SheetCampaignNotFoundError();
    return role === 'gm' ? null : actorId;
  },

  /** Listing a campaign's sheets: any member, who sees only what `access` allows. */
  requireMember(role: CampaignRole | null): CampaignRole {
    if (role === null) throw new SheetCampaignNotFoundError();
    return role;
  },
};
