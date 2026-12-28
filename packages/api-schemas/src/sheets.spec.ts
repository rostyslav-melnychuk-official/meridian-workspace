import { describe, expect, it } from 'vitest';
import {
  AssignSheetRequestSchema,
  CreateSheetRequestSchema,
  SetPowerReserveRequestSchema,
  SheetDetailSchema,
  SheetSummarySchema,
  UpdateSheetRequestSchema,
} from './sheets.js';

/** The failing fields of a create request, as `path → message`. */
function problems(body: Record<string, unknown>): Record<string, string> {
  const result = CreateSheetRequestSchema.safeParse(body);
  return Object.fromEntries(
    (result.error?.issues ?? []).map((i) => [i.path.join('.'), i.message] as const),
  );
}

describe('SheetContentSchema', () => {
  it('character-sheets › New sheet starts blank', () => {
    expect(CreateSheetRequestSchema.parse({ heroName: 'Sketch' })).toEqual({
      heroName: 'Sketch',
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
    });
  });

  it('character-sheets › Sheet content is checked', () => {
    expect(
      problems({
        heroName: '   ',
        brawler: 7,
        symbol: -7,
        tactician: 1.5,
        powerReserve: 6,
        origin: 'я'.repeat(2001),
        signatureMoves: Array.from({ length: 21 }, (_, i) => `Move ${i.toString()}`),
        alliesAndEnemies: ['ok', 'я'.repeat(301)],
        realName: 'я'.repeat(81),
      }),
    ).toEqual({
      heroName: 'validation.required',
      realName: 'validation.tooLong',
      brawler: 'validation.outOfRange',
      symbol: 'validation.outOfRange',
      tactician: 'validation.outOfRange',
      powerReserve: 'validation.outOfRange',
      origin: 'validation.tooLong',
      signatureMoves: 'validation.tooMany',
      'alliesAndEnemies.1': 'validation.tooLong',
    });
    expect(problems({ heroName: 'я'.repeat(81) })).toEqual({ heroName: 'validation.tooLong' });
  });

  it('accepts the limits themselves', () => {
    expect(
      problems({
        heroName: '🦸'.repeat(80),
        brawler: -6,
        stuntman: 6,
        powerReserve: 5,
        origin: 'я'.repeat(2000),
        signatureMoves: Array.from({ length: 20 }, () => 'я'.repeat(300)),
      }),
    ).toEqual({});
  });

  it('character-sheets › Blank list items are dropped', () => {
    const content = CreateSheetRequestSchema.parse({
      heroName: 'Sketch',
      signatureMoves: ['  Ink storm  ', '', '   '],
    });
    expect(content.signatureMoves).toEqual(['Ink storm']);
  });

  it('counts list items after blanks are dropped', () => {
    const moves = [...Array.from({ length: 20 }, () => 'move'), '', '  '];
    expect(problems({ heroName: 'Sketch', signatureMoves: moves })).toEqual({});
  });

  it('character-sheets › Player content is kept as written', () => {
    const content = CreateSheetRequestSchema.parse({
      heroName: 'Sketch',
      realName: '  Рен Оказакі ',
      abilities: '"Тіло виділяє чорнила – ними я малюю"\nДругий рядок',
    });
    expect(content.realName).toBe('Рен Оказакі');
    expect(content.abilities).toBe('"Тіло виділяє чорнила – ними я малюю"\nДругий рядок');
  });
});

describe('sheet requests', () => {
  it('needs a positive version to save', () => {
    expect(UpdateSheetRequestSchema.safeParse({ content: { heroName: 'S' } }).success).toBe(false);
    expect(
      UpdateSheetRequestSchema.safeParse({ version: 0, content: { heroName: 'S' } }).success,
    ).toBe(false);
    expect(UpdateSheetRequestSchema.parse({ version: 3, content: { heroName: 'S' } }).version).toBe(
      3,
    );
  });

  it('character-sheets › Power reserve level is checked', () => {
    expect(SetPowerReserveRequestSchema.safeParse({ level: -1 }).success).toBe(false);
    expect(SetPowerReserveRequestSchema.safeParse({ level: 6 }).success).toBe(false);
    expect(SetPowerReserveRequestSchema.parse({ level: 0 })).toEqual({ level: 0, reason: '' });
  });

  it('character-sheets › Reason is optional', () => {
    expect(SetPowerReserveRequestSchema.parse({ level: 1 }).reason).toBe('');
    expect(SetPowerReserveRequestSchema.parse({ level: 1, reason: '  \n ' }).reason).toBe('');
    expect(SetPowerReserveRequestSchema.parse({ level: 1, reason: ' Бій з Чемпіоном ' })).toEqual({
      level: 1,
      reason: 'Бій з Чемпіоном',
    });
  });

  it('character-sheets › Reason length is checked', () => {
    for (const letter of ['я', '🦸']) {
      const at = (n: number) =>
        SetPowerReserveRequestSchema.safeParse({ level: 1, reason: letter.repeat(n) });
      expect(at(300).success).toBe(true);
      expect(at(301).error?.issues.map((i) => [i.path.join('.'), i.message])).toEqual([
        ['reason', 'validation.tooLong'],
      ]);
    }
  });

  it('unassigns with null', () => {
    expect(AssignSheetRequestSchema.parse({ userId: null })).toEqual({ userId: null });
    expect(AssignSheetRequestSchema.safeParse({ userId: 'nope' }).success).toBe(false);
  });
});

describe('SheetSummarySchema', () => {
  it('carries the four stats and the power reserve', () => {
    const summary = {
      id: '0193f4a0-0000-7000-8000-000000000001',
      heroName: 'Sketch',
      status: 'active',
      brawler: 1,
      stuntman: 4,
      tactician: 2,
      symbol: -1,
      powerReserve: 2,
      assignee: null,
      myAccess: 'manage',
    };
    expect(SheetSummarySchema.parse(summary)).toEqual(summary);
    expect(SheetSummarySchema.safeParse({ ...summary, symbol: undefined }).success).toBe(false);
  });
});

describe('SheetDetailSchema', () => {
  it('has no email and an optional assignee', () => {
    const detail = SheetDetailSchema.parse({
      id: '0193f4a0-0000-7000-8000-000000000001',
      campaignId: '0193f4a0-0000-7000-8000-000000000002',
      status: 'active',
      version: 1,
      assignee: null,
      content: { heroName: 'Sketch' },
      myAccess: 'manage',
      createdAt: '2026-12-21T10:00:00.000Z',
      updatedAt: '2026-12-21T10:00:00.000Z',
    });
    expect(detail.assignee).toBeNull();
    expect(detail.content.powerReserve).toBe(0);
  });
});
