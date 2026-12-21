import type { Sheet as SheetRow } from '../../../../generated/prisma/client.js';
import { SheetContent } from '../../domain/sheet-content.js';
import { Sheet, type SheetStatus } from '../../domain/sheet.js';

/** `sheet` rows ↔ domain sheets. Prisma models never leave this folder. */
export const SheetPersistenceMapper = {
  toDomain(row: SheetRow): Sheet {
    return Sheet.restore({
      id: row.id,
      campaignId: row.campaignId,
      assigneeId: row.assigneeId,
      status: status(row.status),
      version: row.version,
      content: SheetContent.restore({
        heroName: row.heroName,
        realName: row.realName,
        brawler: row.brawler,
        stuntman: row.stuntman,
        tactician: row.tactician,
        symbol: row.symbol,
        powerReserve: row.powerReserve,
        origin: row.origin,
        abilities: row.abilities,
        limitations: row.limitations,
        signatureMoves: row.signatureMoves,
        alliesAndEnemies: row.alliesAndEnemies,
      }),
      createdBy: row.createdBy,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    });
  },

  /** The columns a save writes: everything but the id, campaign, creator and creation time. */
  toChangedRow(sheet: Sheet) {
    const c = sheet.content;
    return {
      assigneeId: sheet.assigneeId,
      status: sheet.status,
      version: sheet.version,
      heroName: c.heroName,
      realName: c.realName,
      brawler: c.brawler,
      stuntman: c.stuntman,
      tactician: c.tactician,
      symbol: c.symbol,
      powerReserve: c.powerReserve,
      origin: c.origin,
      abilities: c.abilities,
      limitations: c.limitations,
      signatureMoves: [...c.signatureMoves],
      alliesAndEnemies: [...c.alliesAndEnemies],
      updatedAt: sheet.updatedAt,
    };
  },

  toNewRow(sheet: Sheet) {
    return {
      id: sheet.id,
      campaignId: sheet.campaignId,
      createdBy: sheet.createdBy,
      createdAt: sheet.createdAt,
      ...SheetPersistenceMapper.toChangedRow(sheet),
    };
  },
};

function status(value: string): SheetStatus {
  if (value === 'active' || value === 'archived') return value;
  throw new Error(`unknown sheet status in storage: ${value}`);
}
