import type {
  CampaignDetail,
  SheetAssignee,
  SheetContentInput,
  SheetDetail,
  SheetStatus,
  SheetSummary,
} from '@meridian/api-schemas';
import type { StatIcon } from '@meridian/ui';
import type { MessageId } from '../../../shared/i18n';
import { appPaths } from '../../../shared/lib/app-paths';
import { contentLang } from '../../../shared/lib/content-lang';

const STATUS_LABEL: Record<SheetStatus, MessageId> = {
  active: 'sheets.status.active',
  archived: 'sheets.status.archived',
};

/** Who plays the hero, as the panel and the sheet show it. Names are shown as written. */
export interface AssigneeView {
  userId: string;
  name: string;
  nameLang: string | undefined;
  avatarUrl: string | undefined;
  /** Left or was removed from the campaign; the GM can hand the sheet to someone else. */
  isFormerMember: boolean;
}

function toAssigneeView(assignee: SheetAssignee | null): AssigneeView | null {
  if (!assignee) return null;
  return {
    userId: assignee.userId,
    name: assignee.displayName,
    nameLang: contentLang(assignee.displayName),
    avatarUrl: assignee.avatarUrl,
    isFormerMember: !assignee.isMember,
  };
}

type StatKey = 'brawler' | 'stuntman' | 'tactician' | 'symbol';

/** The four stats in the paper sheet's order, with its icons and paint colours. */
export const STATS: readonly {
  key: StatKey;
  labelId: MessageId;
  icon: StatIcon;
  accent: 'red' | 'blue' | 'yellow';
}[] = [
  { key: 'brawler', labelId: 'sheet.stat.brawler', icon: 'fist', accent: 'red' },
  { key: 'stuntman', labelId: 'sheet.stat.stuntman', icon: 'leap', accent: 'blue' },
  { key: 'tactician', labelId: 'sheet.stat.tactician', icon: 'plan', accent: 'yellow' },
  { key: 'symbol', labelId: 'sheet.stat.symbol', icon: 'megaphone', accent: 'red' },
];

/** One stat with its value, for the sheet's strip and the list's row. */
export interface StatView {
  key: StatKey;
  labelId: MessageId;
  icon: StatIcon;
  accent: 'red' | 'blue' | 'yellow';
  value: number;
}

const toStats = (values: Record<StatKey, number>): StatView[] =>
  STATS.map((stat) => ({ ...stat, value: values[stat.key] }));

/** One row of the Characters panel. What it offers comes from `myAccess`; game decides. */
export interface SheetRowView {
  id: string;
  heroName: string;
  heroNameLang: string | undefined;
  href: string;
  isArchived: boolean;
  statusLabelId: MessageId;
  stats: StatView[];
  powerReserve: number;
  assignee: AssigneeView | null;
  /** The viewer is the GM: show the row menu. */
  canManage: boolean;
}

export function toSheetRow(campaignId: string, sheet: SheetSummary): SheetRowView {
  return {
    id: sheet.id,
    heroName: sheet.heroName,
    heroNameLang: contentLang(sheet.heroName),
    href: appPaths.sheet(campaignId, sheet.id),
    isArchived: sheet.status === 'archived',
    statusLabelId: STATUS_LABEL[sheet.status],
    stats: toStats(sheet),
    powerReserve: sheet.powerReserve,
    assignee: toAssigneeView(sheet.assignee),
    canManage: sheet.myAccess === 'manage',
  };
}

/** Someone the GM can hand a sheet to. */
export interface PlayerOption {
  userId: string;
  name: string;
  nameLang: string | undefined;
}

export function toPlayerOptions(campaign: CampaignDetail): PlayerOption[] {
  return campaign.members
    .filter((member) => member.membership === 'player')
    .map((member) => ({
      userId: member.userId,
      name: member.displayName,
      nameLang: contentLang(member.displayName),
    }));
}

/**
 * A player may create their own sheet when none of theirs is active (players only see their own
 * sheets, so that is every active row). The GM can always create one.
 */
export function canCreateOwnSheet(sheets: readonly SheetSummary[]): boolean {
  return !sheets.some((sheet) => sheet.status === 'active');
}

/** The power-reserve levels 0–5 with the paper sheet's lines (design §12). */
export const POWER_RESERVE_LEVELS: readonly { titleId: MessageId; lineId?: MessageId }[] = [
  { titleId: 'sheet.powerReserve.level.0' },
  { titleId: 'sheet.powerReserve.level.1', lineId: 'sheet.powerReserve.level.1.line' },
  { titleId: 'sheet.powerReserve.level.2', lineId: 'sheet.powerReserve.level.2.line' },
  { titleId: 'sheet.powerReserve.level.3', lineId: 'sheet.powerReserve.level.3.line' },
  { titleId: 'sheet.powerReserve.level.4', lineId: 'sheet.powerReserve.level.4.line' },
  { titleId: 'sheet.powerReserve.level.5' },
];

/** Player-written text with the `lang` to show it in (Cyrillic → `uk`). */
export interface WrittenText {
  text: string;
  lang: string | undefined;
}

const written = (text: string): WrittenText => ({ text, lang: contentLang(text) });
const writtenOrNull = (text: string): WrittenText | null => (text ? written(text) : null);

export interface SheetView {
  id: string;
  campaignHref: string;
  heroName: WrittenText;
  /** Null when unknown (empty). */
  realName: WrittenText | null;
  stats: StatView[];
  powerReserve: number;
  signatureMoves: WrittenText[];
  /** Null when not filled in, like the other texts. */
  abilities: WrittenText | null;
  limitations: WrittenText | null;
  alliesAndEnemies: WrittenText[];
  origin: WrittenText | null;
  isArchived: boolean;
  /** Edit form and power reserve changes: the assigned player or the GM, on an active sheet. */
  canEdit: boolean;
  assignee: AssigneeView | null;
}

export function toSheetView(sheet: SheetDetail): SheetView {
  const { content } = sheet;
  const isArchived = sheet.status === 'archived';
  return {
    id: sheet.id,
    campaignHref: appPaths.campaign(sheet.campaignId),
    heroName: written(content.heroName),
    realName: writtenOrNull(content.realName),
    stats: toStats(content),
    powerReserve: content.powerReserve,
    signatureMoves: content.signatureMoves.map(written),
    abilities: writtenOrNull(content.abilities),
    limitations: writtenOrNull(content.limitations),
    alliesAndEnemies: content.alliesAndEnemies.map(written),
    origin: writtenOrNull(content.origin),
    isArchived,
    canEdit: !isArchived && sheet.myAccess !== 'read',
    assignee: toAssigneeView(sheet.assignee),
  };
}

/** The edit form's starting values: the sheet's content as saved. */
export function toFormValues(sheet: SheetDetail): SheetContentInput {
  return { ...sheet.content };
}

/** Field limits for the form's steppers and lists (UI may not import api-schemas values). */
export { SHEET_LIMITS } from '@meridian/api-schemas';
