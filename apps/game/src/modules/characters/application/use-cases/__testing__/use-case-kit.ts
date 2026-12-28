import { ALL_PERMISSIONS } from '@meridian/permissions';
import { Actor } from '@meridian/service-kit';
import { FixedClock, SequentialIdGenerator } from '@meridian/service-kit/testing';
import type { SheetContentInput } from '../../../domain/sheet-content.js';
import { InMemoryCampaignsFacade } from '../../ports/__fakes__/in-memory-campaigns.facade.js';
import { InMemorySheetRepository } from '../../ports/__fakes__/in-memory-sheet.repository.js';
import { AssignSheetUseCase } from '../assign-sheet.use-case.js';
import { CreateSheetUseCase } from '../create-sheet.use-case.js';
import { DeleteSheetUseCase } from '../delete-sheet.use-case.js';
import { GetSheetUseCase } from '../get-sheet.use-case.js';
import { ListSheetsUseCase } from '../list-sheets.use-case.js';
import { SetPowerReserveUseCase } from '../set-power-reserve.use-case.js';
import { SetSheetStatusUseCase } from '../set-sheet-status.use-case.js';
import { UpdateSheetUseCase } from '../update-sheet.use-case.js';

/** Test users: ids are UUIDs, as the gateway forwards them. */
export const users = {
  gm: '00000000-0000-7000-8000-0000000000a1',
  player1: '00000000-0000-7000-8000-0000000000b1',
  player2: '00000000-0000-7000-8000-0000000000b2',
  admin: '00000000-0000-7000-8000-0000000000c1',
  stranger: '00000000-0000-7000-8000-0000000000d1',
} as const;

/** The admin holds every permission, which gives no access to sheets. */
export const actors = {
  gm: new Actor(users.gm, ['game.campaign.create']),
  player1: new Actor(users.player1),
  player2: new Actor(users.player2),
  admin: new Actor(users.admin, ALL_PERMISSIONS),
  stranger: new Actor(users.stranger),
};

/** Campaign A: GM `gm`, players 1 and 2. Campaign B: GM `gm`, player 1. */
export const campaigns = {
  a: '00000000-0000-7000-8000-0000000000e1',
  b: '00000000-0000-7000-8000-0000000000e2',
} as const;

/** Sheet content with every field, as the gateway sends it. */
export function content(
  heroName: string,
  change: Partial<SheetContentInput> = {},
): SheetContentInput {
  return {
    heroName,
    realName: '',
    brawler: 0,
    stuntman: 0,
    tactician: 0,
    symbol: 0,
    powerReserve: 0,
    origin: '',
    abilities: '',
    limitations: '',
    signatureMoves: [],
    alliesAndEnemies: [],
    ...change,
  };
}

/** Every sheet use case over in-memory adapters, a fixed clock and predictable ids. */
export function useCaseKit() {
  const sheets = new InMemorySheetRepository();
  const membership = new InMemoryCampaignsFacade()
    .set(campaigns.a, users.gm, 'gm')
    .set(campaigns.a, users.player1, 'player')
    .set(campaigns.a, users.player2, 'player')
    .set(campaigns.b, users.gm, 'gm')
    .set(campaigns.b, users.player1, 'player');
  const ids = new SequentialIdGenerator();
  const clock = new FixedClock('2026-12-21T10:00:00.000Z');

  const kit = {
    sheets,
    membership,
    clock,
    create: new CreateSheetUseCase(sheets, membership, ids, clock),
    list: new ListSheetsUseCase(sheets, membership),
    get: new GetSheetUseCase(sheets, membership),
    update: new UpdateSheetUseCase(sheets, membership, clock),
    setPowerReserve: new SetPowerReserveUseCase(sheets, membership, ids, clock),
    assign: new AssignSheetUseCase(sheets, membership, clock),
    setStatus: new SetSheetStatusUseCase(sheets, membership, clock),
    remove: new DeleteSheetUseCase(sheets, membership),
    /** A sheet the GM created in campaign A and assigned to `player`; returns its id. */
    async sheetOf(player: 'player1' | 'player2', heroName = 'Sketch'): Promise<string> {
      const { sheet } = await kit.create.execute({
        actor: actors.gm,
        campaignId: campaigns.a,
        content: content(heroName),
      });
      await kit.assign.execute({ actor: actors.gm, sheetId: sheet.id, assigneeId: users[player] });
      return sheet.id;
    },
  };
  return kit;
}

/** The error code a promise rejects with. */
export async function codeOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
    return 'resolved';
  } catch (error) {
    return (error as { code?: string }).code ?? String(error);
  }
}
