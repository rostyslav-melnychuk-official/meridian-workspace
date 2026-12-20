import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TestOidcIssuer } from '../../../../../test/support/oidc-issuer.js';
import { GoogleOAuthProvider } from './google-oauth.provider.js';

const redirectUrl = 'http://localhost:8080/api/auth/google/callback';
const issuer = new TestOidcIssuer();
let provider: GoogleOAuthProvider;

beforeAll(async () => {
  await issuer.start();
  provider = new GoogleOAuthProvider({
    clientId: issuer.clientId,
    clientSecret: 'secret',
    redirectUrl,
    issuerUrl: issuer.url,
    allowInsecureIssuer: true,
  });
});

afterAll(async () => {
  await issuer.stop();
});

describe('GoogleOAuthProvider', () => {
  it('builds an authorization URL with PKCE, state, scope and the login hint', async () => {
    const url = new URL(
      await provider.authorizationUrl({
        state: 's1',
        codeVerifier: 'v'.repeat(43),
        loginHint: 'me@gmail.com',
      }),
    );

    expect(`${url.origin}${url.pathname}`).toBe(`${issuer.url}/authorize`);
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      client_id: issuer.clientId,
      redirect_uri: redirectUrl,
      response_type: 'code',
      scope: 'openid email profile',
      state: 's1',
      code_challenge_method: 'S256',
      login_hint: 'me@gmail.com',
    });
    expect(url.searchParams.get('code_challenge')).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('exchanges a code for the profile in the ID token', async () => {
    issuer.issue('good', {
      requireVerifier: true,
      claims: {
        sub: 'google-1',
        email: 'champion@example.com',
        email_verified: true,
        name: 'Чемпіон',
        picture: 'https://lh3.googleusercontent.com/a/photo',
      },
    });

    const profile = await provider.exchange({
      code: 'good',
      state: 's1',
      codeVerifier: 'v'.repeat(43),
    });

    expect(profile).toEqual({
      subject: 'google-1',
      email: 'champion@example.com',
      emailVerified: true,
      displayName: 'Чемпіон',
      avatarUrl: 'https://lh3.googleusercontent.com/a/photo',
    });
    const request = issuer.tokenRequests.at(-1);
    expect(request?.get('code_verifier')).toBe('v'.repeat(43));
    expect(request?.get('redirect_uri')).toBe(redirectUrl);
  });

  it('reports an unverified email as unverified', async () => {
    issuer.issue('unverified', {
      claims: { sub: 'google-2', email: 'x@example.com', email_verified: false },
    });

    await expect(
      provider.exchange({ code: 'unverified', state: 's', codeVerifier: 'v'.repeat(43) }),
    ).resolves.toMatchObject({
      emailVerified: false,
      displayName: 'x@example.com',
      avatarUrl: null,
    });
  });

  it('turns a refused code into SIGN_IN_FAILED', async () => {
    await expect(
      provider.exchange({ code: 'unknown', state: 's', codeVerifier: 'v'.repeat(43) }),
    ).rejects.toMatchObject({ code: 'SIGN_IN_FAILED' });
  });

  it('turns an unreachable issuer into SIGN_IN_FAILED', async () => {
    const offline = new GoogleOAuthProvider({
      clientId: 'c',
      clientSecret: 's',
      redirectUrl,
      issuerUrl: 'http://127.0.0.1:1',
      allowInsecureIssuer: true,
    });

    await expect(
      offline.authorizationUrl({ state: 's', codeVerifier: 'v'.repeat(43) }),
    ).rejects.toMatchObject({ code: 'SIGN_IN_FAILED' });
  });
});
