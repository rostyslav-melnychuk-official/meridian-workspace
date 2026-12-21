import type { CampaignsFacade } from '../../../campaigns/campaigns.facade.js';
import { SheetNotFoundError, SheetVersionConflictError } from '../../domain/errors.js';
import { SheetPolicy, type CampaignRole, type SheetAccess } from '../../domain/sheet-policy.js';
import type { Sheet } from '../../domain/sheet.js';
import type { SheetRepository } from '../ports/sheet.repository.js';

/** A sheet as one actor sees it. */
export interface SheetView {
  readonly sheet: Sheet;
  readonly access: SheetAccess;
  /** False when the sheet is assigned to someone who is no longer a player (a former member). */
  readonly assigneeIsMember: boolean;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Whether `value` can be an id. Anything else names no sheet, campaign or user. */
export function isUuid(value: string): boolean {
  return UUID.test(value);
}

/** The sheet and the actor's role in its campaign; "not found" for unknown or malformed ids. */
export async function loadSheet(
  sheets: SheetRepository,
  campaigns: CampaignsFacade,
  sheetId: string,
  actorId: string,
): Promise<{ sheet: Sheet; role: CampaignRole | null }> {
  if (!isUuid(sheetId)) throw new SheetNotFoundError();
  const sheet = await sheets.findById(sheetId);
  if (!sheet) throw new SheetNotFoundError();
  return { sheet, role: await campaigns.membershipOf(sheet.campaignId, actorId) };
}

/** The view of a sheet the actor is known to see. */
export async function viewOf(
  campaigns: CampaignsFacade,
  sheet: Sheet,
  actorId: string,
  role: CampaignRole | null,
): Promise<SheetView> {
  const access = SheetPolicy.requireSee(actorId, role, sheet);
  const assigneeIsMember =
    sheet.assigneeId === null ||
    (await campaigns.playerIds(sheet.campaignId)).has(sheet.assigneeId);
  return { sheet, access, assigneeIsMember };
}

/**
 * Runs a read-change-save step again when someone else saved in between. For changes that name no
 * version (power reserve, assignee, status): each re-reads and re-checks, so the last write wins.
 */
export async function retryOnConflict<T>(step: () => Promise<T>, attempts = 3): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await step();
    } catch (error) {
      if (!(error instanceof SheetVersionConflictError) || attempt >= attempts) throw error;
    }
  }
}
