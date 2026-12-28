import {
  SheetAccess,
  SheetStatus,
  type Sheet,
  type SheetSummary,
} from '@meridian/contracts/game/v1/character_service';
import { describe, expect, it } from 'vitest';
import { CharacterMapper as M } from './character.mapper.js';

const content = {
  heroName: 'Sketch',
  realName: 'Рен Оказакі',
  brawler: 1,
  stuntman: 4,
  tactician: 2,
  symbol: -1,
  powerReserve: 2,
  origin: '',
  abilities: '',
  limitations: '',
  signatureMoves: ['Ink'],
  alliesAndEnemies: [],
};
const sheet: Sheet = {
  id: 's1',
  campaignId: 'c1',
  status: SheetStatus.SHEET_STATUS_ARCHIVED,
  version: 4,
  assignee: { userId: 'p1', isMember: false },
  content,
  myAccess: SheetAccess.SHEET_ACCESS_READ,
  createdAt: new Date('2026-12-21T10:00:00.000Z'),
  updatedAt: new Date('2026-12-21T11:00:00.000Z'),
};

describe('CharacterMapper', () => {
  it('maps a sheet with its assignee and access', () => {
    expect(M.toSheet(sheet)).toEqual({
      id: 's1',
      campaignId: 'c1',
      status: 'archived',
      version: 4,
      assignee: { userId: 'p1', isMember: false },
      content,
      myAccess: 'read',
      createdAt: '2026-12-21T10:00:00.000Z',
      updatedAt: '2026-12-21T11:00:00.000Z',
    });
  });

  it('reads an unset assignee and empty lists left out by proto-loader', () => {
    const bare = {
      ...sheet,
      assignee: undefined,
      content: { ...content, signatureMoves: undefined, alliesAndEnemies: undefined },
    } as unknown as Sheet;
    expect(M.toSheet(bare)).toMatchObject({
      assignee: null,
      content: { signatureMoves: [], alliesAndEnemies: [] },
    });
    expect(M.toSummaries({ sheets: undefined } as never)).toEqual([]);
  });

  it('maps summaries', () => {
    expect(
      M.toSummaries({
        sheets: [
          {
            id: 's1',
            heroName: 'Sketch',
            status: SheetStatus.SHEET_STATUS_ACTIVE,
            brawler: 1,
            stuntman: 4,
            tactician: 2,
            symbol: -1,
            powerReserve: 3,
            myAccess: SheetAccess.SHEET_ACCESS_MANAGE,
          },
        ],
      }),
    ).toEqual([
      {
        id: 's1',
        heroName: 'Sketch',
        status: 'active',
        brawler: 1,
        stuntman: 4,
        tactician: 2,
        symbol: -1,
        powerReserve: 3,
        assignee: null,
        myAccess: 'manage',
      },
    ]);
  });

  it('reads stats an older game does not send as 0', () => {
    const older = {
      id: 's1',
      heroName: 'Sketch',
      status: SheetStatus.SHEET_STATUS_ACTIVE,
      powerReserve: 3,
      myAccess: SheetAccess.SHEET_ACCESS_MANAGE,
    } as SheetSummary;
    expect(M.toSummaries({ sheets: [older] })).toMatchObject([
      { brawler: 0, stuntman: 0, tactician: 0, symbol: 0, powerReserve: 3 },
    ]);
  });

  it('refuses unknown enum values', () => {
    expect(() => M.toSheet({ ...sheet, myAccess: SheetAccess.SHEET_ACCESS_UNSPECIFIED })).toThrow(
      /access/,
    );
    expect(() => M.toSheet({ ...sheet, status: SheetStatus.SHEET_STATUS_UNSPECIFIED })).toThrow(
      /status/,
    );
  });
});
