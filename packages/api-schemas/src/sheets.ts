import { z } from 'zod';

/**
 * Character sheets (character-sheets spec). Field rules match the `game` service's domain; errors
 * are message IDs, so the web form shows them translated (frontend-forms). Lengths count Unicode
 * code points, so a Cyrillic letter or an emoji counts once.
 */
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

function codePoints(text: string): number {
  return text.match(/./gsu)?.length ?? 0;
}

const atMost = (max: number) => (text: string) => codePoints(text) <= max;

/** Required, trimmed, 1–80 characters. */
export const HeroNameSchema = z
  .string()
  .trim()
  .min(1, { error: 'validation.required' })
  .refine(atMost(SHEET_LIMITS.nameMax), { error: 'validation.tooLong' });

/** Optional, trimmed, up to 80 characters; empty when unknown. */
export const RealNameSchema = z
  .string()
  .trim()
  .refine(atMost(SHEET_LIMITS.nameMax), { error: 'validation.tooLong' });

/** Brawler, Stuntman, Tactician, Symbol: an integer from −6 to +6. */
export const StatSchema = z
  .number()
  .int({ error: 'validation.outOfRange' })
  .min(SHEET_LIMITS.statMin, { error: 'validation.outOfRange' })
  .max(SHEET_LIMITS.statMax, { error: 'validation.outOfRange' });

/** 0 (fresh) to 5 (out of the fight). */
export const PowerReserveSchema = z
  .number()
  .int({ error: 'validation.outOfRange' })
  .min(SHEET_LIMITS.powerReserveMin, { error: 'validation.outOfRange' })
  .max(SHEET_LIMITS.powerReserveMax, { error: 'validation.outOfRange' });

/** Why the power reserve changed: optional, trimmed, up to 300 characters, kept as written. */
export const PowerReserveReasonSchema = z
  .string()
  .trim()
  .refine(atMost(SHEET_LIMITS.reasonMax), { error: 'validation.tooLong' });

/** Origin, abilities, limitations: plain text kept as written (line breaks too), ≤ 2000. */
export const SheetTextSchema = z
  .string()
  .refine(atMost(SHEET_LIMITS.textMax), { error: 'validation.tooLong' });

/**
 * Signature moves, allies and enemies: up to 20 items, each trimmed and up to 300 characters.
 * Blank items are dropped. Items are checked before blanks go, so an error's path
 * (`signatureMoves.3`) points at the item the user typed.
 */
export const SheetListSchema = z
  .array(
    z.string().trim().refine(atMost(SHEET_LIMITS.listItemMax), { error: 'validation.tooLong' }),
  )
  .transform((items) => items.filter((item) => item !== ''))
  .pipe(z.array(z.string()).max(SHEET_LIMITS.listMaxItems, { error: 'validation.tooMany' }));

/**
 * Everything a player writes on a sheet. In requests only `heroName` is required; the rest
 * defaults to blank (0 for numbers, empty text and lists). Responses always carry every field.
 */
export const SheetContentSchema = z
  .object({
    heroName: HeroNameSchema,
    realName: RealNameSchema.default(''),
    brawler: StatSchema.default(0),
    stuntman: StatSchema.default(0),
    tactician: StatSchema.default(0),
    symbol: StatSchema.default(0),
    powerReserve: PowerReserveSchema.default(0),
    origin: SheetTextSchema.default(''),
    abilities: SheetTextSchema.default(''),
    limitations: SheetTextSchema.default(''),
    signatureMoves: SheetListSchema.default([]),
    alliesAndEnemies: SheetListSchema.default([]),
  })
  .meta({ id: 'SheetContent' });

/** What the web form edits and sends. */
export type SheetContentInput = z.input<typeof SheetContentSchema>;
/** A whole, checked sheet content. */
export type SheetContent = z.output<typeof SheetContentSchema>;

export const SheetStatusSchema = z.enum(['active', 'archived']);
export type SheetStatus = z.infer<typeof SheetStatusSchema>;

/**
 * What the caller may do with a sheet, decided by `game`: `read` (archived), `edit` (the assigned
 * player of an active sheet), `manage` (the campaign's GM: edit when active, assign, archive,
 * restore, delete). The web app uses it only to show controls.
 */
export const SheetAccessSchema = z.enum(['read', 'edit', 'manage']);
export type SheetAccess = z.infer<typeof SheetAccessSchema>;

/** Who a sheet is assigned to. Never carries an email. */
export const SheetAssigneeSchema = z
  .object({
    userId: z.uuid(),
    /** "Unknown user" when identity has no profile for the id. */
    displayName: z.string(),
    avatarUrl: z.url().optional(),
    /** False for a former member (left or removed); the GM can reassign the sheet. */
    isMember: z.boolean(),
  })
  .meta({ id: 'SheetAssignee' });

export type SheetAssignee = z.infer<typeof SheetAssigneeSchema>;

/** `POST /api/campaigns/{campaignId}/sheets`: the new sheet's content. */
export const CreateSheetRequestSchema = SheetContentSchema.meta({ id: 'CreateSheetRequest' });
export type CreateSheetRequest = z.input<typeof CreateSheetRequestSchema>;

/**
 * `PUT /api/sheets/{sheetId}`: the whole content, edited from `version`. `content.powerReserve` is
 * checked but ignored: the sheet keeps its level, which only the power-reserve route changes.
 */
export const UpdateSheetRequestSchema = z
  .object({ version: z.number().int().positive(), content: SheetContentSchema })
  .meta({ id: 'UpdateSheetRequest' });

export type UpdateSheetRequest = z.input<typeof UpdateSheetRequestSchema>;

/**
 * `PUT /api/sheets/{sheetId}/power-reserve`: the new level and, optionally, why. The level the
 * sheet already has changes nothing.
 */
export const SetPowerReserveRequestSchema = z
  .object({ level: PowerReserveSchema, reason: PowerReserveReasonSchema.default('') })
  .meta({ id: 'SetPowerReserveRequest' });

export type SetPowerReserveRequest = z.input<typeof SetPowerReserveRequestSchema>;

/** `PUT /api/sheets/{sheetId}/assignee`: a player of the campaign, or `null` to unassign. */
export const AssignSheetRequestSchema = z
  .object({ userId: z.uuid().nullable() })
  .meta({ id: 'AssignSheetRequest' });

export type AssignSheetRequest = z.infer<typeof AssignSheetRequestSchema>;

/** `PUT /api/sheets/{sheetId}/status`: archive or restore. */
export const SetSheetStatusRequestSchema = z
  .object({ status: SheetStatusSchema })
  .meta({ id: 'SetSheetStatusRequest' });

export type SetSheetStatusRequest = z.infer<typeof SetSheetStatusRequestSchema>;

/** One sheet in a campaign's list. */
export const SheetSummarySchema = z
  .object({
    id: z.uuid(),
    heroName: z.string(),
    status: SheetStatusSchema,
    brawler: z.number().int(),
    stuntman: z.number().int(),
    tactician: z.number().int(),
    symbol: z.number().int(),
    powerReserve: z.number().int(),
    assignee: SheetAssigneeSchema.nullable(),
    myAccess: SheetAccessSchema,
  })
  .meta({ id: 'SheetSummary' });

export type SheetSummary = z.infer<typeof SheetSummarySchema>;

/** `GET /api/campaigns/{campaignId}/sheets`: the sheets the caller sees, by hero name. */
export const SheetListResponseSchema = z
  .object({ sheets: z.array(SheetSummarySchema) })
  .meta({ id: 'SheetList' });

export type SheetListResponse = z.infer<typeof SheetListResponseSchema>;

/** One sheet, as returned by every route that reads or changes it. */
export const SheetDetailSchema = z
  .object({
    id: z.uuid(),
    campaignId: z.uuid(),
    status: SheetStatusSchema,
    /** Send it back as `version` when saving the content. */
    version: z.number().int().positive(),
    assignee: SheetAssigneeSchema.nullable(),
    content: SheetContentSchema,
    myAccess: SheetAccessSchema,
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .meta({ id: 'SheetDetail' });

export type SheetDetail = z.output<typeof SheetDetailSchema>;

/** Path parameters. */
export const SheetParamsSchema = z.object({ sheetId: z.uuid() });

/** Problem `code`s of character sheets (character-sheets spec). */
export const SheetErrorCodeSchema = z.enum([
  /** 404: no such sheet, or the caller doesn't see it. */
  'SHEET_NOT_FOUND',
  /** 409: the player would have a second active sheet in the campaign. */
  'ACTIVE_SHEET_EXISTS',
  /** 422: sheets are assigned only to current players of their campaign. */
  'NOT_A_PLAYER',
  /** 422: archived sheets are read-only until restored. */
  'SHEET_ARCHIVED',
  /** 409: someone saved the sheet since the version this edit started from. */
  'SHEET_VERSION_CONFLICT',
]);

export type SheetErrorCode = z.infer<typeof SheetErrorCodeSchema>;
