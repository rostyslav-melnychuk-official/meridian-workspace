import type { SheetAccess, SheetContent, SheetStatus } from '@meridian/api-schemas';
import type { Actor } from '@meridian/service-kit';

/** Who a sheet is assigned to, as `game` knows it: an id, not yet a name. */
export interface GameSheetAssignee {
  userId: string;
  /** False for a former member of the campaign. */
  isMember: boolean;
}

/** One sheet as the caller sees it, before the assignee's profile is added. */
export interface GameSheet {
  id: string;
  campaignId: string;
  status: SheetStatus;
  version: number;
  assignee: GameSheetAssignee | null;
  content: SheetContent;
  myAccess: SheetAccess;
  createdAt: string;
  updatedAt: string;
}

/** One sheet in a campaign's list, before the assignee's profile is added. */
export interface GameSheetSummary {
  id: string;
  heroName: string;
  status: SheetStatus;
  brawler: number;
  stuntman: number;
  tactician: number;
  symbol: number;
  powerReserve: number;
  assignee: GameSheetAssignee | null;
  myAccess: SheetAccess;
}

/**
 * The gateway's view of `game`'s CharacterService (character-sheets spec). Every call acts for the
 * actor and `game` decides access; errors (`SHEET_NOT_FOUND`, `SHEET_VERSION_CONFLICT`, …) reach
 * ProblemDetailsFilter as gRPC errors.
 */
export abstract class CharacterClient {
  abstract createSheet(actor: Actor, campaignId: string, content: SheetContent): Promise<GameSheet>;
  /** The sheets of the campaign the caller sees, by hero name. */
  abstract listSheets(actor: Actor, campaignId: string): Promise<GameSheetSummary[]>;
  abstract getSheet(actor: Actor, sheetId: string): Promise<GameSheet>;
  /** The whole content, if the sheet is still at `version`. */
  abstract updateSheet(
    actor: Actor,
    sheetId: string,
    version: number,
    content: SheetContent,
  ): Promise<GameSheet>;
  /** `reason` is why it changed; empty when none was given. */
  abstract setPowerReserve(
    actor: Actor,
    sheetId: string,
    level: number,
    reason: string,
  ): Promise<GameSheet>;
  /** `null` unassigns. */
  abstract assignSheet(actor: Actor, sheetId: string, userId: string | null): Promise<GameSheet>;
  abstract setSheetStatus(actor: Actor, sheetId: string, status: SheetStatus): Promise<GameSheet>;
  abstract deleteSheet(actor: Actor, sheetId: string): Promise<void>;
}
