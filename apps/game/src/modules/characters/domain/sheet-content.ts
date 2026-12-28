import { InvalidSheetContentError } from './errors.js';

/** Limits of the character-sheets spec. Lengths are Unicode code points. */
export const SHEET_LIMITS = {
  nameMax: 80,
  statMin: -6,
  statMax: 6,
  powerReserveMin: 0,
  powerReserveMax: 5,
  textMax: 2000,
  listMaxItems: 20,
  listItemMax: 300,
  reasonMax: 300,
} as const;

export const STATS = ['brawler', 'stuntman', 'tactician', 'symbol'] as const;
export type StatName = (typeof STATS)[number];

/** Everything a player writes on a sheet, as given (before checking). */
export interface SheetContentInput {
  readonly heroName: string;
  readonly realName: string;
  readonly brawler: number;
  readonly stuntman: number;
  readonly tactician: number;
  readonly symbol: number;
  readonly powerReserve: number;
  readonly origin: string;
  readonly abilities: string;
  readonly limitations: string;
  readonly signatureMoves: readonly string[];
  readonly alliesAndEnemies: readonly string[];
}

/**
 * A sheet's checked content (character-sheets spec "Sheet content"): names trimmed, numbers in
 * range, texts kept as written, list items trimmed with blanks dropped. Any language.
 */
export class SheetContent implements SheetContentInput {
  private constructor(private readonly props: SheetContentInput) {}

  /** Checks every field; throws one error naming every invalid field. */
  static of(input: SheetContentInput): SheetContent {
    const problems: string[] = [];
    const heroName = input.heroName.trim();
    if (heroName === '') problems.push('heroName: fill this in');
    else if (codePoints(heroName) > SHEET_LIMITS.nameMax) problems.push('heroName: too long');
    const realName = input.realName.trim();
    if (codePoints(realName) > SHEET_LIMITS.nameMax) problems.push('realName: too long');
    for (const stat of STATS) {
      if (!inRange(input[stat], SHEET_LIMITS.statMin, SHEET_LIMITS.statMax)) {
        problems.push(`${stat}: out of range`);
      }
    }
    if (!isPowerReserve(input.powerReserve)) problems.push('powerReserve: out of range');
    for (const field of ['origin', 'abilities', 'limitations'] as const) {
      if (codePoints(input[field]) > SHEET_LIMITS.textMax) problems.push(`${field}: too long`);
    }
    const lists = {
      signatureMoves: cleanList(input.signatureMoves, 'signatureMoves', problems),
      alliesAndEnemies: cleanList(input.alliesAndEnemies, 'alliesAndEnemies', problems),
    };
    if (problems.length > 0) throw new InvalidSheetContentError(problems);
    return new SheetContent({ ...input, heroName, realName, ...lists });
  }

  /** A new sheet: the hero name and blanks everywhere else. */
  static blank(heroName: string): SheetContent {
    return SheetContent.of({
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
    });
  }

  /** Content read back from storage, already checked when it was saved. */
  static restore(props: SheetContentInput): SheetContent {
    return new SheetContent(props);
  }

  withPowerReserve(level: number): SheetContent {
    if (!isPowerReserve(level)) throw new InvalidSheetContentError(['powerReserve: out of range']);
    return new SheetContent({ ...this.props, powerReserve: level });
  }

  get heroName(): string {
    return this.props.heroName;
  }
  get realName(): string {
    return this.props.realName;
  }
  get brawler(): number {
    return this.props.brawler;
  }
  get stuntman(): number {
    return this.props.stuntman;
  }
  get tactician(): number {
    return this.props.tactician;
  }
  get symbol(): number {
    return this.props.symbol;
  }
  get powerReserve(): number {
    return this.props.powerReserve;
  }
  get origin(): string {
    return this.props.origin;
  }
  get abilities(): string {
    return this.props.abilities;
  }
  get limitations(): string {
    return this.props.limitations;
  }
  get signatureMoves(): readonly string[] {
    return this.props.signatureMoves;
  }
  get alliesAndEnemies(): readonly string[] {
    return this.props.alliesAndEnemies;
  }

  /** A plain copy, for mapping to storage and transport. */
  toJSON(): SheetContentInput {
    return { ...this.props };
  }
}

function isPowerReserve(level: number): boolean {
  return inRange(level, SHEET_LIMITS.powerReserveMin, SHEET_LIMITS.powerReserveMax);
}

function inRange(value: number, min: number, max: number): boolean {
  return Number.isInteger(value) && value >= min && value <= max;
}

/** Trims items, checks each (index as typed), drops blanks, then checks the count. */
function cleanList(items: readonly string[], field: string, problems: string[]): string[] {
  const trimmed = items.map((item) => item.trim());
  trimmed.forEach((item, i) => {
    if (codePoints(item) > SHEET_LIMITS.listItemMax)
      problems.push(`${field}.${i.toString()}: too long`);
  });
  const kept = trimmed.filter((item) => item !== '');
  if (kept.length > SHEET_LIMITS.listMaxItems) problems.push(`${field}: too many items`);
  return kept;
}

/** Length in code points, so a Cyrillic letter or an emoji counts once. */
export function codePoints(text: string): number {
  return text.match(/./gsu)?.length ?? 0;
}
