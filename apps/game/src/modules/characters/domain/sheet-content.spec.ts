import { describe, expect, it } from 'vitest';
import { InvalidSheetContentError } from './errors.js';
import { SheetContent, type SheetContentInput } from './sheet-content.js';

const valid: SheetContentInput = {
  heroName: 'Sketch',
  realName: 'Ren Okazaki',
  brawler: 1,
  stuntman: 4,
  tactician: 2,
  symbol: -1,
  powerReserve: 0,
  origin: '',
  abilities: '',
  limitations: '',
  signatureMoves: [],
  alliesAndEnemies: [],
};

function problemsOf(change: Partial<SheetContentInput>): readonly string[] {
  try {
    SheetContent.of({ ...valid, ...change });
    return [];
  } catch (error) {
    if (error instanceof InvalidSheetContentError) return error.problems;
    throw error;
  }
}

describe('SheetContent', () => {
  it('character-sheets › New sheet starts blank', () => {
    expect(SheetContent.blank('Sketch').toJSON()).toEqual({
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
      problemsOf({
        heroName: '  ',
        brawler: 7,
        symbol: -7,
        tactician: 1.5,
        powerReserve: 6,
        origin: 'я'.repeat(2001),
        signatureMoves: Array.from({ length: 21 }, () => 'move'),
        alliesAndEnemies: ['я'.repeat(301)],
      }),
    ).toEqual([
      'heroName: fill this in',
      'brawler: out of range',
      'tactician: out of range',
      'symbol: out of range',
      'powerReserve: out of range',
      'origin: too long',
      'signatureMoves: too many items',
      'alliesAndEnemies.0: too long',
    ]);
    expect(problemsOf({ heroName: 'я'.repeat(81), realName: 'я'.repeat(81) })).toEqual([
      'heroName: too long',
      'realName: too long',
    ]);
  });

  it('accepts the limits themselves', () => {
    expect(
      problemsOf({
        heroName: '🦸'.repeat(80),
        brawler: -6,
        stuntman: 6,
        powerReserve: 5,
        abilities: 'я'.repeat(2000),
        signatureMoves: Array.from({ length: 20 }, () => 'я'.repeat(300)),
      }),
    ).toEqual([]);
  });

  it('character-sheets › Blank list items are dropped', () => {
    const content = SheetContent.of({ ...valid, signatureMoves: ['  Ink storm  ', '', '   '] });
    expect(content.signatureMoves).toEqual(['Ink storm']);
  });

  it('character-sheets › Player content is kept as written', () => {
    const content = SheetContent.of({
      ...valid,
      realName: ' Рен Оказакі ',
      abilities: '  Тіло виділяє чорнила – ними я малюю\nДругий рядок  ',
    });
    expect(content.realName).toBe('Рен Оказакі');
    expect(content.abilities).toBe('  Тіло виділяє чорнила – ними я малюю\nДругий рядок  ');
  });

  it('changes only the power reserve, within 0..5', () => {
    const content = SheetContent.of(valid);
    expect(content.withPowerReserve(3).toJSON()).toEqual({ ...valid, powerReserve: 3 });
    expect(() => content.withPowerReserve(6)).toThrow(InvalidSheetContentError);
    expect(() => content.withPowerReserve(-1)).toThrow(InvalidSheetContentError);
  });
});
