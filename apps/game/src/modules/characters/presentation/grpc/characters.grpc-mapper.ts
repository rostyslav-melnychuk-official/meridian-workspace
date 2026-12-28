import {
  SheetAccess as SheetAccessProto,
  SheetStatus as SheetStatusProto,
  type Sheet as SheetProto,
  type SheetContent as SheetContentProto,
  type SheetSummary,
} from '@meridian/contracts/game/v1/character_service';
import type { SheetView } from '../../application/use-cases/sheet-view.js';
import { InvalidSheetContentError } from '../../domain/errors.js';
import type { SheetContent, SheetContentInput } from '../../domain/sheet-content.js';
import type { SheetAccess } from '../../domain/sheet-policy.js';
import type { SheetStatus } from '../../domain/sheet.js';

const ACCESS: Record<SheetAccess, SheetAccessProto> = {
  read: SheetAccessProto.SHEET_ACCESS_READ,
  edit: SheetAccessProto.SHEET_ACCESS_EDIT,
  manage: SheetAccessProto.SHEET_ACCESS_MANAGE,
};

/** Proto ↔ domain for the sheet RPCs. */
export const CharactersGrpcMapper = {
  /** A request's content, unchecked: the domain checks it. Missing content is blank. */
  contentInput(content: SheetContentProto | undefined): SheetContentInput {
    return {
      heroName: content?.heroName ?? '',
      realName: content?.realName ?? '',
      brawler: content?.brawler ?? 0,
      stuntman: content?.stuntman ?? 0,
      tactician: content?.tactician ?? 0,
      symbol: content?.symbol ?? 0,
      powerReserve: content?.powerReserve ?? 0,
      origin: content?.origin ?? '',
      abilities: content?.abilities ?? '',
      limitations: content?.limitations ?? '',
      signatureMoves: content?.signatureMoves ?? [],
      alliesAndEnemies: content?.alliesAndEnemies ?? [],
    };
  },

  /** Why the level changed. proto-loader leaves it out when an older gateway doesn't send it. */
  reason(reason: string | undefined): string {
    return reason ?? '';
  },

  status(status: SheetStatusProto): SheetStatus {
    if (status === SheetStatusProto.SHEET_STATUS_ACTIVE) return 'active';
    if (status === SheetStatusProto.SHEET_STATUS_ARCHIVED) return 'archived';
    throw new InvalidSheetContentError(['status: choose active or archived']);
  },

  statusToProto(status: SheetStatus): SheetStatusProto {
    return status === 'active'
      ? SheetStatusProto.SHEET_STATUS_ACTIVE
      : SheetStatusProto.SHEET_STATUS_ARCHIVED;
  },

  content(content: SheetContent): SheetContentProto {
    return {
      ...content.toJSON(),
      signatureMoves: [...content.signatureMoves],
      alliesAndEnemies: [...content.alliesAndEnemies],
    };
  },

  sheet(view: SheetView): SheetProto {
    const { sheet } = view;
    return {
      id: sheet.id,
      campaignId: sheet.campaignId,
      status: CharactersGrpcMapper.statusToProto(sheet.status),
      version: sheet.version,
      ...assignee(view),
      content: CharactersGrpcMapper.content(sheet.content),
      myAccess: ACCESS[view.access],
      createdAt: sheet.createdAt,
      updatedAt: sheet.updatedAt,
    };
  },

  summary(view: SheetView): SheetSummary {
    const { sheet } = view;
    return {
      id: sheet.id,
      heroName: sheet.content.heroName,
      status: CharactersGrpcMapper.statusToProto(sheet.status),
      brawler: sheet.content.brawler,
      stuntman: sheet.content.stuntman,
      tactician: sheet.content.tactician,
      symbol: sheet.content.symbol,
      powerReserve: sheet.content.powerReserve,
      ...assignee(view),
      myAccess: ACCESS[view.access],
    };
  },
};

function assignee(view: SheetView) {
  const userId = view.sheet.assigneeId;
  return userId === null ? {} : { assignee: { userId, isMember: view.assigneeIsMember } };
}
