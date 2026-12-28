import {
  SetPowerReserveRequestSchema,
  SheetContentSchema,
  type CampaignDetail,
  type MeResponse,
  type SheetAccess,
  type SheetContent,
  type SheetDetail,
  type SheetStatus,
} from '@meridian/api-schemas';
import { delay, http, HttpResponse } from 'msw';

interface StoredSheet {
  id: string;
  campaignId: string;
  status: SheetStatus;
  version: number;
  assigneeId: string | null;
  content: SheetContent;
  createdAt: string;
  updatedAt: string;
}

function problem(status: number, code: string) {
  return HttpResponse.json(
    { type: 'about:blank', title: code, status, code },
    { status, headers: { 'Content-Type': 'application/problem+json' } },
  );
}

const blank = (heroName: string) => SheetContentSchema.parse({ heroName });

/** People who aren't (any longer) in a `dev:mock` campaign but still have a sheet there. */
const FORMER_MEMBERS: Record<string, string> = {
  '5d1c2f9e-3b7a-4e0d-8a61-2c9b7f4e1d22': 'Тактик',
};

/**
 * `dev:mock` sheets, following game's rules (design §3–6): the GM sees and manages every sheet,
 * a player only their own; one active sheet per player; archived sheets are read-only; a stale
 * `version` is a 409. Changes last until the page reloads.
 */
export function sheetHandlers(me: MeResponse, campaigns: CampaignDetail[]) {
  const [gmCampaign, playerCampaign] = campaigns;
  if (!gmCampaign || !playerCampaign) throw new Error('dev:mock needs a GM and a player campaign');
  const rookie = gmCampaign.members.find((m) => m.membership === 'player');
  const at = '2026-12-21T12:00:00.000Z';
  const sheets: StoredSheet[] = [
    {
      id: '9a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c01',
      campaignId: gmCampaign.id,
      status: 'active',
      version: 1,
      assigneeId: null,
      content: { ...blank('Тінь'), brawler: 1, stuntman: 2 },
      createdAt: at,
      updatedAt: at,
    },
    {
      id: '9a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c02',
      campaignId: gmCampaign.id,
      status: 'active',
      version: 4,
      assigneeId: rookie?.userId ?? null,
      content: {
        ...blank('Rocket Girl'),
        realName: 'Mia Torres',
        stuntman: 3,
        symbol: 1,
        powerReserve: 1,
        origin: 'Built her own jetpack from scrap after the blackout.',
        signatureMoves: ['Afterburner', 'Sky dive'],
      },
      createdAt: at,
      updatedAt: at,
    },
    {
      id: '9a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c03',
      campaignId: gmCampaign.id,
      status: 'active',
      version: 2,
      assigneeId: '5d1c2f9e-3b7a-4e0d-8a61-2c9b7f4e1d22',
      content: { ...blank('Стратег'), tactician: 4, powerReserve: 3 },
      createdAt: at,
      updatedAt: at,
    },
    {
      id: '9a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c04',
      campaignId: gmCampaign.id,
      status: 'archived',
      version: 7,
      assigneeId: null,
      content: { ...blank('Полум’я'), brawler: 4, powerReserve: 5 },
      createdAt: at,
      updatedAt: at,
    },
    {
      id: '9a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c05',
      campaignId: playerCampaign.id,
      status: 'active',
      version: 3,
      assigneeId: me.id,
      content: {
        heroName: 'Чемпіон',
        realName: 'Рен Оказакі',
        brawler: 3,
        stuntman: 1,
        tactician: -1,
        symbol: 2,
        powerReserve: 2,
        origin: 'Вижив після аварії на Меридіані.\nТепер чує, як гуде місто.',
        abilities: 'Надлюдська сила; ударна хвиля.',
        limitations: 'Не контролює силу, коли злиться.',
        signatureMoves: ['Удар грому', 'Leap of faith'],
        alliesAndEnemies: ['Тактик (друг)', 'Доктор Тиша (ворог)'],
      },
      createdAt: at,
      updatedAt: at,
    },
  ];

  const campaignOf = (id: unknown) => campaigns.find((c) => c.id === id);
  const isGm = (campaign: CampaignDetail) => campaign.myMembership === 'gm';

  function accessOf(sheet: StoredSheet): SheetAccess | null {
    const campaign = campaignOf(sheet.campaignId);
    if (!campaign) return null;
    if (isGm(campaign)) return 'manage';
    if (sheet.assigneeId !== me.id) return null;
    return sheet.status === 'active' ? 'edit' : 'read';
  }

  function assigneeOf(sheet: StoredSheet, campaign: CampaignDetail) {
    if (!sheet.assigneeId) return null;
    const member = campaign.members.find((m) => m.userId === sheet.assigneeId);
    return {
      userId: sheet.assigneeId,
      displayName: member?.displayName ?? FORMER_MEMBERS[sheet.assigneeId] ?? 'Unknown user',
      isMember: member !== undefined,
    };
  }

  function detailOf(sheet: StoredSheet): SheetDetail {
    const campaign = campaignOf(sheet.campaignId);
    const myAccess = accessOf(sheet);
    if (!campaign || !myAccess) throw new Error('not visible');
    return { ...sheet, assignee: assigneeOf(sheet, campaign), myAccess };
  }

  /** The sheet, if the caller sees it; otherwise the 404 game answers. */
  function visible(id: unknown): StoredSheet | null {
    const sheet = sheets.find((s) => s.id === id);
    return sheet && accessOf(sheet) ? sheet : null;
  }

  const hasActiveSheet = (campaignId: string, userId: string, except?: string) =>
    sheets.some(
      (s) =>
        s.campaignId === campaignId &&
        s.assigneeId === userId &&
        s.status === 'active' &&
        s.id !== except,
    );

  function touch(sheet: StoredSheet) {
    sheet.version += 1;
    sheet.updatedAt = new Date().toISOString();
  }

  return [
    http.get('/api/campaigns/:campaignId/sheets', async ({ params }) => {
      await delay(300);
      const campaign = campaignOf(params.campaignId);
      if (!campaign) return problem(404, 'CAMPAIGN_NOT_FOUND');
      return HttpResponse.json({
        sheets: sheets
          .filter((s) => s.campaignId === campaign.id && accessOf(s))
          .map((s) => {
            const detail = detailOf(s);
            return {
              id: s.id,
              heroName: s.content.heroName,
              status: s.status,
              brawler: s.content.brawler,
              stuntman: s.content.stuntman,
              tactician: s.content.tactician,
              symbol: s.content.symbol,
              powerReserve: s.content.powerReserve,
              assignee: detail.assignee,
              myAccess: detail.myAccess,
            };
          })
          .sort((a, b) => a.heroName.localeCompare(b.heroName)),
      });
    }),
    http.post('/api/campaigns/:campaignId/sheets', async ({ params, request }) => {
      await delay(300);
      const campaign = campaignOf(params.campaignId);
      if (!campaign) return problem(404, 'CAMPAIGN_NOT_FOUND');
      const parsed = SheetContentSchema.safeParse(await request.json());
      if (!parsed.success) return problem(400, 'VALIDATION_FAILED');
      const assigneeId = isGm(campaign) ? null : me.id;
      if (assigneeId && hasActiveSheet(campaign.id, assigneeId)) {
        return problem(409, 'ACTIVE_SHEET_EXISTS');
      }
      const now = new Date().toISOString();
      const sheet: StoredSheet = {
        id: crypto.randomUUID(),
        campaignId: campaign.id,
        status: 'active',
        version: 1,
        assigneeId,
        content: parsed.data,
        createdAt: now,
        updatedAt: now,
      };
      sheets.push(sheet);
      return HttpResponse.json(detailOf(sheet), { status: 201 });
    }),
    http.get('/api/sheets/:sheetId', async ({ params }) => {
      await delay(300);
      const sheet = visible(params.sheetId);
      return sheet ? HttpResponse.json(detailOf(sheet)) : problem(404, 'SHEET_NOT_FOUND');
    }),
    http.put('/api/sheets/:sheetId', async ({ params, request }) => {
      await delay(400);
      const sheet = visible(params.sheetId);
      if (!sheet) return problem(404, 'SHEET_NOT_FOUND');
      if (sheet.status === 'archived') return problem(422, 'SHEET_ARCHIVED');
      const body = (await request.json()) as { version: number; content: unknown };
      const parsed = SheetContentSchema.safeParse(body.content);
      if (!parsed.success) return problem(400, 'VALIDATION_FAILED');
      if (body.version !== sheet.version) return problem(409, 'SHEET_VERSION_CONFLICT');
      // As in game: a content save never changes the power reserve.
      sheet.content = { ...parsed.data, powerReserve: sheet.content.powerReserve };
      touch(sheet);
      return HttpResponse.json(detailOf(sheet));
    }),
    http.put('/api/sheets/:sheetId/power-reserve', async ({ params, request }) => {
      await delay(250);
      const sheet = visible(params.sheetId);
      if (!sheet) return problem(404, 'SHEET_NOT_FOUND');
      if (sheet.status === 'archived') return problem(422, 'SHEET_ARCHIVED');
      const parsed = SetPowerReserveRequestSchema.safeParse(await request.json());
      if (!parsed.success) return problem(400, 'VALIDATION_FAILED');
      const { level } = parsed.data;
      if (sheet.content.powerReserve !== level) {
        sheet.content = { ...sheet.content, powerReserve: level };
        touch(sheet);
      }
      return HttpResponse.json(detailOf(sheet));
    }),
    http.put('/api/sheets/:sheetId/assignee', async ({ params, request }) => {
      await delay(300);
      const sheet = visible(params.sheetId);
      if (!sheet) return problem(404, 'SHEET_NOT_FOUND');
      const campaign = campaignOf(sheet.campaignId);
      if (!campaign || !isGm(campaign)) return problem(403, 'CAMPAIGN_GM_REQUIRED');
      const { userId } = (await request.json()) as { userId: string | null };
      if (userId !== null) {
        const member = campaign.members.find((m) => m.userId === userId);
        if (member?.membership !== 'player') return problem(422, 'NOT_A_PLAYER');
        if (sheet.status === 'active' && hasActiveSheet(campaign.id, userId, sheet.id)) {
          return problem(409, 'ACTIVE_SHEET_EXISTS');
        }
      }
      if (sheet.assigneeId !== userId) {
        sheet.assigneeId = userId;
        touch(sheet);
      }
      return HttpResponse.json(detailOf(sheet));
    }),
    http.put('/api/sheets/:sheetId/status', async ({ params, request }) => {
      await delay(300);
      const sheet = visible(params.sheetId);
      if (!sheet) return problem(404, 'SHEET_NOT_FOUND');
      const campaign = campaignOf(sheet.campaignId);
      if (!campaign || !isGm(campaign)) return problem(403, 'CAMPAIGN_GM_REQUIRED');
      const { status } = (await request.json()) as { status: SheetStatus };
      if (
        status === 'active' &&
        sheet.assigneeId &&
        hasActiveSheet(campaign.id, sheet.assigneeId, sheet.id)
      ) {
        return problem(409, 'ACTIVE_SHEET_EXISTS');
      }
      if (sheet.status !== status) {
        sheet.status = status;
        touch(sheet);
      }
      return HttpResponse.json(detailOf(sheet));
    }),
    http.delete('/api/sheets/:sheetId', async ({ params }) => {
      await delay(300);
      const sheet = visible(params.sheetId);
      if (!sheet) return problem(404, 'SHEET_NOT_FOUND');
      const campaign = campaignOf(sheet.campaignId);
      if (!campaign || !isGm(campaign)) return problem(403, 'CAMPAIGN_GM_REQUIRED');
      sheets.splice(sheets.indexOf(sheet), 1);
      return new HttpResponse(null, { status: 204 });
    }),
  ];
}
