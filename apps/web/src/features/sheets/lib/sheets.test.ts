import { describe, expect, it } from 'vitest';
import {
  aCampaignDetail,
  aSheetDetail,
  aSheetSummary,
  CAMPAIGN_ID,
  SHEET_ID,
} from '../../../test/fixtures';
import { canCreateOwnSheet, toPlayerOptions, toSheetRow, toSheetView } from './sheets';

describe('toSheetRow', () => {
  it('links to the sheet and shows the assignee as written', () => {
    const row = toSheetRow(CAMPAIGN_ID, aSheetSummary());

    expect(row).toMatchObject({
      heroName: 'Чемпіон',
      heroNameLang: 'uk',
      href: `/campaigns/${CAMPAIGN_ID}/sheets/${SHEET_ID}`,
      isArchived: false,
      statusLabelId: 'sheets.status.active',
      canManage: true,
      assignee: { name: 'Чемпіон Сили', nameLang: 'uk', isFormerMember: false },
    });
  });

  it('carries the four stats in the paper sheet’s order, and the power reserve', () => {
    const row = toSheetRow(CAMPAIGN_ID, aSheetSummary());

    expect(row.stats.map((s) => [s.key, s.value])).toEqual([
      ['brawler', 1],
      ['stuntman', 4],
      ['tactician', 2],
      ['symbol', -1],
    ]);
    expect(row.powerReserve).toBe(2);
  });

  it('marks former members, unassigned and archived sheets, and read access', () => {
    const former = aSheetSummary({
      assignee: { userId: SHEET_ID, displayName: 'Rookie', isMember: false },
    });
    expect(toSheetRow(CAMPAIGN_ID, former).assignee).toEqual({
      userId: SHEET_ID,
      name: 'Rookie',
      nameLang: undefined,
      avatarUrl: undefined,
      isFormerMember: true,
    });
    expect(toSheetRow(CAMPAIGN_ID, aSheetSummary({ assignee: null })).assignee).toBeNull();
    const archived = toSheetRow(
      CAMPAIGN_ID,
      aSheetSummary({ status: 'archived', myAccess: 'read' }),
    );
    expect(archived).toMatchObject({
      isArchived: true,
      statusLabelId: 'sheets.status.archived',
      canManage: false,
    });
  });
});

describe('toPlayerOptions', () => {
  it('offers the campaign’s players, not the GM', () => {
    expect(toPlayerOptions(aCampaignDetail()).map((p) => p.name)).toEqual([
      'Чемпіон Сили',
      'Rookie',
    ]);
  });
});

describe('canCreateOwnSheet', () => {
  it('is true until the player has an active sheet', () => {
    expect(canCreateOwnSheet([])).toBe(true);
    expect(canCreateOwnSheet([aSheetSummary({ status: 'archived' })])).toBe(true);
    expect(canCreateOwnSheet([aSheetSummary()])).toBe(false);
  });
});

describe('toSheetView', () => {
  it('puts the stats in the paper sheet’s order with their icons', () => {
    const view = toSheetView(aSheetDetail());

    expect(view.stats.map((s) => [s.labelId, s.icon, s.value])).toEqual([
      ['sheet.stat.brawler', 'fist', 3],
      ['sheet.stat.stuntman', 'leap', 1],
      ['sheet.stat.tactician', 'plan', -1],
      ['sheet.stat.symbol', 'megaphone', 2],
    ]);
    expect(view.campaignHref).toBe(`/campaigns/${CAMPAIGN_ID}`);
  });

  it('character-sheets › Ukrainian sheet content is shown as written', () => {
    const view = toSheetView(aSheetDetail());

    expect(view.realName).toEqual({ text: 'Рен Оказакі', lang: 'uk' });
    expect(view.signatureMoves[0]).toEqual({ text: 'Удар грому', lang: 'uk' });
    expect(view.origin?.text).toContain('\n');
  });

  it('leaves empty fields empty, and an unknown real name unknown', () => {
    const sheet = aSheetDetail();
    const view = toSheetView(
      aSheetDetail({
        content: { ...sheet.content, realName: '', limitations: '', alliesAndEnemies: [] },
      }),
    );

    expect(view.realName).toBeNull();
    expect(view.limitations).toBeNull();
    expect(view.alliesAndEnemies).toEqual([]);
  });

  it('allows editing only an active sheet the viewer may edit', () => {
    expect(toSheetView(aSheetDetail({ myAccess: 'edit' })).canEdit).toBe(true);
    expect(toSheetView(aSheetDetail({ myAccess: 'manage' })).canEdit).toBe(true);
    expect(toSheetView(aSheetDetail({ myAccess: 'read' })).canEdit).toBe(false);
    const archived = toSheetView(aSheetDetail({ status: 'archived', myAccess: 'read' }));
    expect(archived).toMatchObject({ isArchived: true, canEdit: false });
  });
});
