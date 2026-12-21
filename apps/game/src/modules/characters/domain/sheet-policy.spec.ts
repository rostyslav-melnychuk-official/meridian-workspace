import { describe, expect, it } from 'vitest';
import { SheetContent } from './sheet-content.js';
import { SheetPolicy, type CampaignRole } from './sheet-policy.js';
import { Sheet, type SheetStatus } from './sheet.js';

const me = '00000000-0000-7000-8000-0000000000b1';
const other = '00000000-0000-7000-8000-0000000000b2';

function sheetOf(assigneeId: string | null, status: SheetStatus): Sheet {
  return Sheet.create({
    id: 's',
    campaignId: 'c',
    assigneeId,
    content: SheetContent.blank('Sketch'),
    createdBy: 'gm',
    now: new Date(0),
  }).withStatus(status, new Date(0));
}

/** The code a policy check throws, or 'ok'. */
function outcome(check: () => unknown): string {
  try {
    check();
    return 'ok';
  } catch (error) {
    return (error as { code: string }).code;
  }
}

type Who = 'gm' | 'assigned player' | 'other player' | 'non-member';
const cases: { who: Who; role: CampaignRole | null; assignee: string | null }[] = [
  { who: 'gm', role: 'gm', assignee: me },
  { who: 'assigned player', role: 'player', assignee: me },
  { who: 'other player', role: 'player', assignee: other },
  // Holding every permission changes nothing: the policy never looks at permissions.
  { who: 'non-member', role: null, assignee: me },
];

const expected: Record<Who, Record<SheetStatus, [string, string, string, string]>> = {
  //                       access    see   edit              manage
  gm: {
    active: ['manage', 'ok', 'ok', 'ok'],
    archived: ['manage', 'ok', 'SHEET_ARCHIVED', 'ok'],
  },
  'assigned player': {
    active: ['edit', 'ok', 'ok', 'CAMPAIGN_GM_REQUIRED'],
    archived: ['read', 'ok', 'SHEET_ARCHIVED', 'CAMPAIGN_GM_REQUIRED'],
  },
  'other player': {
    active: ['none', 'SHEET_NOT_FOUND', 'SHEET_NOT_FOUND', 'SHEET_NOT_FOUND'],
    archived: ['none', 'SHEET_NOT_FOUND', 'SHEET_NOT_FOUND', 'SHEET_NOT_FOUND'],
  },
  'non-member': {
    active: ['none', 'SHEET_NOT_FOUND', 'SHEET_NOT_FOUND', 'SHEET_NOT_FOUND'],
    archived: ['none', 'SHEET_NOT_FOUND', 'SHEET_NOT_FOUND', 'SHEET_NOT_FOUND'],
  },
};

describe('SheetPolicy', () => {
  for (const { who, role, assignee } of cases) {
    for (const status of ['active', 'archived'] as const) {
      it(`${who}, ${status} sheet`, () => {
        const sheet = sheetOf(assignee, status);
        expect([
          SheetPolicy.access(me, role, sheet) ?? 'none',
          outcome(() => SheetPolicy.requireSee(me, role, sheet)),
          outcome(() => {
            SheetPolicy.requireEdit(me, role, sheet);
          }),
          outcome(() => {
            SheetPolicy.requireManage(me, role, sheet);
          }),
        ]).toEqual(expected[who][status]);
      });
    }
  }

  it('the GM sees an unassigned sheet, a player does not', () => {
    const sheet = sheetOf(null, 'active');
    expect(SheetPolicy.access(me, 'gm', sheet)).toBe('manage');
    expect(SheetPolicy.access(me, 'player', sheet)).toBeNull();
  });

  it("assigns a GM's new sheet to nobody and a player's to themselves", () => {
    expect(SheetPolicy.assigneeOfNewSheet(me, 'gm')).toBeNull();
    expect(SheetPolicy.assigneeOfNewSheet(me, 'player')).toBe(me);
    expect(outcome(() => SheetPolicy.assigneeOfNewSheet(me, null))).toBe('CAMPAIGN_NOT_FOUND');
    expect(outcome(() => SheetPolicy.requireMember(null))).toBe('CAMPAIGN_NOT_FOUND');
  });
});
