import { describe, expect, it } from 'vitest';
import { FakeOAuthProvider } from './fake-oauth.provider.js';

const callback = 'http://localhost:8080/api/auth/google/callback';
const provider = new FakeOAuthProvider(callback);

describe('FakeOAuthProvider', () => {
  it('authentication › Test user signs in through the fake provider', async () => {
    const url = await provider.authorizationUrl({
      state: 's1',
      codeVerifier: 'v',
      loginHint: 'player1',
    });

    expect(url).toBe(`${callback}?code=fake%3Aplayer1&state=s1`);
    await expect(
      provider.exchange({ code: 'fake:player1', state: 's1', codeVerifier: 'v' }),
    ).resolves.toEqual({
      subject: 'fake-player1',
      email: 'player1@test.meridian.local',
      emailVerified: true,
      displayName: 'Player1',
      avatarUrl: null,
    });
  });

  it('signs in player1 when no usable test user is named', async () => {
    for (const loginHint of [undefined, 'Not A Name!', 'x'.repeat(41)]) {
      const url = new URL(
        await provider.authorizationUrl({ state: 's', codeVerifier: 'v', loginHint }),
      );
      expect(url.searchParams.get('code')).toBe('fake:player1');
    }
  });

  it('gives unverified- test users an unverified email', async () => {
    await expect(
      provider.exchange({ code: 'fake:unverified-bob', state: 's', codeVerifier: 'v' }),
    ).resolves.toMatchObject({ emailVerified: false, displayName: 'Unverified Bob' });
  });

  it('refuses codes it did not make', async () => {
    await expect(
      provider.exchange({ code: 'real-google-code', state: 's', codeVerifier: 'v' }),
    ).rejects.toMatchObject({ code: 'SIGN_IN_FAILED' });
  });
});
