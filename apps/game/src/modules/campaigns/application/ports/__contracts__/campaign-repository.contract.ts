import { describe, expect, it } from 'vitest';
import { Campaign } from '../../../domain/campaign.js';
import { CampaignName } from '../../../domain/campaign-name.js';
import type { CampaignRepository } from '../campaign.repository.js';

const now = new Date('2026-12-21T10:00:00.000Z');
const later = (minutes: number) => new Date(now.getTime() + minutes * 60_000);
const id = (n: number) => `00000000-0000-7000-8000-${n.toString().padStart(12, '0')}`;

/** A new campaign `n` named `name`, GM'd by user `gm`, with invite code `code-n`. */
function newCampaign(n: number, gm: number, name = `Campaign ${n.toString()}`) {
  return Campaign.create({
    id: id(n),
    name: CampaignName.of(name),
    inviteCode: `code-${n.toString()}`,
    gmUserId: id(gm),
    now,
  });
}

/**
 * Behaviour every CampaignRepository has, run against the in-memory fake and the Prisma adapter
 * (backend-testing). `make` returns a repository over an empty store; ids must be UUIDs.
 */
export function campaignRepositoryContract(make: () => Promise<CampaignRepository>): void {
  describe('CampaignRepository contract', () => {
    it('stores a campaign with its GM and reads both back', async () => {
      const repo = await make();
      const { campaign, gm } = newCampaign(1, 100, 'Нові герої');

      await repo.create(campaign, gm);

      await expect(repo.findById(id(1))).resolves.toEqual(campaign);
      await expect(repo.findByInviteCode('code-1')).resolves.toEqual(campaign);
      await expect(repo.membershipOf(id(1), id(100))).resolves.toBe('gm');
      await expect(repo.members(id(1))).resolves.toEqual([gm]);
    });

    it('finds nothing for unknown ids, codes and members', async () => {
      const repo = await make();

      await expect(repo.findById(id(9))).resolves.toBeNull();
      await expect(repo.findByInviteCode('nope')).resolves.toBeNull();
      await expect(repo.membershipOf(id(9), id(100))).resolves.toBeNull();
      await expect(repo.members(id(9))).resolves.toEqual([]);
      await expect(repo.listForUser(id(100))).resolves.toEqual([]);
    });

    it('refuses a second campaign with the same invite code and keeps nothing of it', async () => {
      const repo = await make();
      const first = newCampaign(1, 100);
      await repo.create(first.campaign, first.gm);
      const clash = newCampaign(2, 101);

      await expect(
        repo.create(clash.campaign.withInviteCode('code-1'), clash.gm),
      ).rejects.toThrow();
      await expect(repo.findById(id(2))).resolves.toBeNull();
      await expect(repo.membershipOf(id(2), id(101))).resolves.toBeNull();
    });

    it('adds a player once and keeps an existing membership as it was', async () => {
      const repo = await make();
      const { campaign, gm } = newCampaign(1, 100);
      await repo.create(campaign, gm);

      await repo.addPlayerIfAbsent(id(1), id(200), later(1));
      await repo.addPlayerIfAbsent(id(1), id(200), later(5));
      await repo.addPlayerIfAbsent(id(1), id(100), later(6));

      await expect(repo.membershipOf(id(1), id(200))).resolves.toBe('player');
      await expect(repo.membershipOf(id(1), id(100))).resolves.toBe('gm');
      const members = await repo.members(id(1));
      expect(members.map((m) => [m.userId, m.membership, m.joinedAt])).toEqual([
        [id(100), 'gm', now],
        [id(200), 'player', later(1)],
      ]);
    });

    it('lists members GM first, then players by join time', async () => {
      const repo = await make();
      const { campaign, gm } = newCampaign(1, 100);
      await repo.create(campaign, gm);
      await repo.addPlayerIfAbsent(id(1), id(202), later(3));
      await repo.addPlayerIfAbsent(id(1), id(201), later(2));

      const members = await repo.members(id(1));
      expect(members.map((m) => m.userId)).toEqual([id(100), id(201), id(202)]);
    });

    it("lists a user's campaigns by name with their membership and member counts", async () => {
      const repo = await make();
      const b = newCampaign(1, 100, 'Тактики');
      const a = newCampaign(2, 300, 'Alpha');
      const other = newCampaign(3, 300, 'Not mine');
      for (const c of [b, a, other]) await repo.create(c.campaign, c.gm);
      await repo.addPlayerIfAbsent(id(2), id(100), later(1));
      await repo.addPlayerIfAbsent(id(1), id(200), later(1));

      const listed = await repo.listForUser(id(100));

      expect(listed.map((l) => [l.campaign.name, l.myMembership, l.memberCount])).toEqual([
        ['Alpha', 'player', 2],
        ['Тактики', 'gm', 2],
      ]);
    });

    it('saves a new name and invite code; the old code finds nothing', async () => {
      const repo = await make();
      const { campaign, gm } = newCampaign(1, 100);
      await repo.create(campaign, gm);

      const changed = campaign.renamed(CampaignName.of('Season 2')).withInviteCode('code-new');
      await repo.update(changed);

      await expect(repo.findById(id(1))).resolves.toEqual(changed);
      await expect(repo.findByInviteCode('code-1')).resolves.toBeNull();
      await expect(repo.findByInviteCode('code-new')).resolves.toEqual(changed);
    });

    it('removes a player, never the GM, and ignores non-members', async () => {
      const repo = await make();
      const { campaign, gm } = newCampaign(1, 100);
      await repo.create(campaign, gm);
      await repo.addPlayerIfAbsent(id(1), id(200), later(1));

      await repo.removePlayer(id(1), id(200));
      await repo.removePlayer(id(1), id(100));
      await repo.removePlayer(id(1), id(999));

      await expect(repo.membershipOf(id(1), id(200))).resolves.toBeNull();
      await expect(repo.membershipOf(id(1), id(100))).resolves.toBe('gm');
    });
  });
}
