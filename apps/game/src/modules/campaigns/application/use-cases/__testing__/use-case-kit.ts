import { ALL_PERMISSIONS } from '@meridian/permissions';
import { Actor } from '@meridian/service-kit';
import { FixedClock, SequentialIdGenerator } from '@meridian/service-kit/testing';
import { InMemoryCampaignRepository } from '../../ports/__fakes__/in-memory-campaign.repository.js';
import { SequentialInviteCodeGenerator } from '../../ports/__fakes__/sequential-invite-code.generator.js';
import { CreateCampaignUseCase } from '../create-campaign.use-case.js';
import { GetCampaignUseCase } from '../get-campaign.use-case.js';
import { GetInviteUseCase } from '../get-invite.use-case.js';
import { JoinCampaignUseCase } from '../join-campaign.use-case.js';
import { ListMyCampaignsUseCase } from '../list-my-campaigns.use-case.js';
import { RegenerateInviteCodeUseCase } from '../regenerate-invite-code.use-case.js';
import { RemoveMemberUseCase } from '../remove-member.use-case.js';
import { RenameCampaignUseCase } from '../rename-campaign.use-case.js';

/** Test users: ids are UUIDs, as the gateway forwards them. */
export const users = {
  gm: '00000000-0000-7000-8000-0000000000a1',
  player1: '00000000-0000-7000-8000-0000000000b1',
  player2: '00000000-0000-7000-8000-0000000000b2',
  admin: '00000000-0000-7000-8000-0000000000c1',
  stranger: '00000000-0000-7000-8000-0000000000d1',
} as const;

/** Who holds what: the GM can create campaigns, the admin holds everything, players nothing. */
export const actors = {
  gm: new Actor(users.gm, ['game.campaign.create']),
  player1: new Actor(users.player1),
  player2: new Actor(users.player2),
  admin: new Actor(users.admin, ALL_PERMISSIONS),
  stranger: new Actor(users.stranger),
};

/** Every campaign use case over one in-memory repository, a fixed clock and predictable ids. */
export function useCaseKit() {
  const campaigns = new InMemoryCampaignRepository();
  const codes = new SequentialInviteCodeGenerator();
  const ids = new SequentialIdGenerator();
  const clock = new FixedClock('2026-12-21T10:00:00.000Z');

  const kit = {
    campaigns,
    clock,
    create: new CreateCampaignUseCase(campaigns, codes, ids, clock),
    listMine: new ListMyCampaignsUseCase(campaigns),
    get: new GetCampaignUseCase(campaigns),
    rename: new RenameCampaignUseCase(campaigns),
    regenerate: new RegenerateInviteCodeUseCase(campaigns, codes),
    getInvite: new GetInviteUseCase(campaigns),
    join: new JoinCampaignUseCase(campaigns, clock),
    remove: new RemoveMemberUseCase(campaigns),
    /** The GM's campaign "NEW HEROES - MERIDIAN" with player1 joined; returns its id and code. */
    async gmCampaignWithPlayer(): Promise<{ id: string; code: string }> {
      const view = await kit.create.execute({ actor: actors.gm, name: 'NEW HEROES - MERIDIAN' });
      await kit.join.execute({ actor: actors.player1, code: view.campaign.inviteCode });
      return { id: view.campaign.id, code: view.campaign.inviteCode };
    },
  };
  return kit;
}
