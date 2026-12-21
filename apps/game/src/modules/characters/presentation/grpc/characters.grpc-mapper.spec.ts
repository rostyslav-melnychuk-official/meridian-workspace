import { SheetAccess, SheetStatus } from '@meridian/contracts/game/v1/character_service';
import { describe, expect, it } from 'vitest';
import { SheetContent } from '../../domain/sheet-content.js';
import { Sheet } from '../../domain/sheet.js';
import { CharactersGrpcMapper as M } from './characters.grpc-mapper.js';

const now = new Date('2026-12-21T10:00:00.000Z');
const sheet = (assigneeId: string | null) =>
  Sheet.create({
    id: 's1',
    campaignId: 'c1',
    assigneeId,
    content: SheetContent.blank('Sketch'),
    createdBy: 'gm',
    now,
  });

describe('CharactersGrpcMapper', () => {
  it('maps a sheet with its assignee, access and version', () => {
    expect(M.sheet({ sheet: sheet('p1'), access: 'edit', assigneeIsMember: false })).toMatchObject({
      id: 's1',
      campaignId: 'c1',
      status: SheetStatus.SHEET_STATUS_ACTIVE,
      version: 1,
      assignee: { userId: 'p1', isMember: false },
      myAccess: SheetAccess.SHEET_ACCESS_EDIT,
      content: { heroName: 'Sketch', powerReserve: 0, signatureMoves: [] },
      createdAt: now,
    });
  });

  it('leaves the assignee out of an unassigned sheet', () => {
    const summary = M.summary({ sheet: sheet(null), access: 'manage', assigneeIsMember: true });
    expect(summary).toEqual({
      id: 's1',
      heroName: 'Sketch',
      status: SheetStatus.SHEET_STATUS_ACTIVE,
      powerReserve: 0,
      myAccess: SheetAccess.SHEET_ACCESS_MANAGE,
    });
  });

  it('reads missing content as blank, for the domain to refuse', () => {
    expect(M.contentInput(undefined)).toMatchObject({
      heroName: '',
      brawler: 0,
      signatureMoves: [],
    });
  });

  it('refuses an unspecified status', () => {
    expect(() => M.status(SheetStatus.SHEET_STATUS_UNSPECIFIED)).toThrow(/status/);
    expect(M.status(SheetStatus.SHEET_STATUS_ARCHIVED)).toBe('archived');
  });
});
