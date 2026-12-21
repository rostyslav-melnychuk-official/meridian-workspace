import { describe, expect, it } from 'vitest';
import { MAX_PROFILE_IDS } from './get-user-profiles.use-case.js';
import { profileOf, useCaseKit } from './__testing__/use-case-kit.js';

describe('GetUserProfilesUseCase', () => {
  it('returns the users behind known ids, once each, for any signed-in actor', async () => {
    const kit = useCaseKit();
    const gm = await kit.signIn(profileOf('Ростислав'));
    const player = await kit.signIn(profileOf('player1'));
    const actor = await kit.actorOf(player.user.id);

    const users = await kit.profiles.execute({
      actor,
      userIds: [gm.user.id, player.user.id, gm.user.id, '00000000-0000-7000-8000-999999999999'],
    });

    expect(users.map((u) => u.displayName).sort()).toEqual(['player1', 'Ростислав']);
  });

  it('leaves out ids that are not UUIDs instead of failing', async () => {
    const kit = useCaseKit();
    const me = await kit.signIn(profileOf('player1'));

    const users = await kit.profiles.execute({
      actor: await kit.actorOf(me.user.id),
      userIds: ['not-a-uuid', me.user.id],
    });

    expect(users.map((u) => u.id)).toEqual([me.user.id]);
  });

  it(`refuses more than ${MAX_PROFILE_IDS.toString()} ids`, async () => {
    const kit = useCaseKit();
    const me = await kit.signIn(profileOf('player1'));
    const ids = Array.from(
      { length: MAX_PROFILE_IDS + 1 },
      (_, i) => `00000000-0000-7000-8000-${i.toString().padStart(12, '0')}`,
    );

    await expect(
      kit.profiles.execute({ actor: await kit.actorOf(me.user.id), userIds: ids }),
    ).rejects.toMatchObject({ kind: 'invalid', code: 'VALIDATION_FAILED' });
  });
});
