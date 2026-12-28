import type { SheetAccess, SheetContent, SheetStatus } from '@meridian/api-schemas';
import {
  SheetAccess as SheetAccessProto,
  SheetStatus as SheetStatusProto,
  type ListSheetsResponse,
  type Sheet as SheetProto,
  type SheetAssignee as SheetAssigneeProto,
  type SheetContent as SheetContentProto,
} from '@meridian/contracts/game/v1/character_service';
import type { GameSheet, GameSheetAssignee, GameSheetSummary } from './character.client.js';

/** See identity.mapper.ts: proto-loader leaves an empty repeated field out. */
function repeated<T>(list: readonly T[] | undefined): T[] {
  return [...(list ?? [])];
}

/** A stat of a summary; an older `game` doesn't send it, and proto-loader leaves it out. */
function stat(value: number | undefined): number {
  return value ?? 0;
}

function iso(time: Date | undefined, field: string): string {
  if (!time) throw new Error(`game response has no ${field}`);
  return time.toISOString();
}

function status(value: SheetStatusProto): SheetStatus {
  switch (value) {
    case SheetStatusProto.SHEET_STATUS_ACTIVE:
      return 'active';
    case SheetStatusProto.SHEET_STATUS_ARCHIVED:
      return 'archived';
    default:
      throw new Error(`game sent an unknown sheet status: ${String(value)}`);
  }
}

function access(value: SheetAccessProto): SheetAccess {
  switch (value) {
    case SheetAccessProto.SHEET_ACCESS_READ:
      return 'read';
    case SheetAccessProto.SHEET_ACCESS_EDIT:
      return 'edit';
    case SheetAccessProto.SHEET_ACCESS_MANAGE:
      return 'manage';
    default:
      throw new Error(`game sent an unknown sheet access: ${String(value)}`);
  }
}

function assignee(value: SheetAssigneeProto | undefined): GameSheetAssignee | null {
  // proto-loader decodes an unset optional message as undefined or null.
  return value ? { userId: value.userId, isMember: value.isMember } : null;
}

/** proto ↔ the gateway's sheet types. Proto types never reach controllers. */
export const CharacterMapper = {
  statusToProto(value: SheetStatus): SheetStatusProto {
    return value === 'active'
      ? SheetStatusProto.SHEET_STATUS_ACTIVE
      : SheetStatusProto.SHEET_STATUS_ARCHIVED;
  },

  contentToProto(content: SheetContent): SheetContentProto {
    return content;
  },

  content(content: SheetContentProto | undefined): SheetContent {
    if (!content) throw new Error('game response has no sheet content');
    return {
      heroName: content.heroName,
      realName: content.realName,
      brawler: content.brawler,
      stuntman: content.stuntman,
      tactician: content.tactician,
      symbol: content.symbol,
      powerReserve: content.powerReserve,
      origin: content.origin,
      abilities: content.abilities,
      limitations: content.limitations,
      signatureMoves: repeated(content.signatureMoves),
      alliesAndEnemies: repeated(content.alliesAndEnemies),
    };
  },

  toSheet(sheet: SheetProto | undefined): GameSheet {
    if (!sheet) throw new Error('game response has no sheet');
    return {
      id: sheet.id,
      campaignId: sheet.campaignId,
      status: status(sheet.status),
      version: sheet.version,
      assignee: assignee(sheet.assignee),
      content: CharacterMapper.content(sheet.content),
      myAccess: access(sheet.myAccess),
      createdAt: iso(sheet.createdAt, 'created_at'),
      updatedAt: iso(sheet.updatedAt, 'updated_at'),
    };
  },

  toSummaries(res: ListSheetsResponse): GameSheetSummary[] {
    return repeated(res.sheets).map((s) => ({
      id: s.id,
      heroName: s.heroName,
      status: status(s.status),
      brawler: stat(s.brawler),
      stuntman: stat(s.stuntman),
      tactician: stat(s.tactician),
      symbol: stat(s.symbol),
      powerReserve: s.powerReserve,
      assignee: assignee(s.assignee),
      myAccess: access(s.myAccess),
    }));
  },
};
