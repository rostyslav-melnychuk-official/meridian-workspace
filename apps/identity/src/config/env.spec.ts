import { loadEnv } from '@meridian/service-kit';
import { describe, expect, it } from 'vitest';
import { identityEnv } from './env.js';

const base = {
  DATABASE_URL: 'postgresql://identity:x@postgres:5432/identity',
  OTEL_EXPORTER_OTLP_ENDPOINT: 'http://otel:4318',
  OAUTH_REDIRECT_URL: 'http://localhost:8080/api/auth/google/callback',
};

describe('identityEnv', () => {
  it('authentication › Production refuses the fake provider', () => {
    expect(() => loadEnv(identityEnv, { ...base, OAUTH_PROVIDER: 'fake' })).toThrow(
      /OAUTH_PROVIDER: fake is not allowed when NODE_ENV=production/,
    );
  });

  it('accepts the fake provider outside production, without Google credentials', () => {
    const env = loadEnv(identityEnv, { ...base, NODE_ENV: 'development', OAUTH_PROVIDER: 'fake' });

    expect(env.OAUTH_PROVIDER).toBe('fake');
  });

  it('requires the Google client id and secret for the Google provider', () => {
    expect(() => loadEnv(identityEnv, base)).toThrow(
      /GOOGLE_CLIENT_ID: required[\s\S]*GOOGLE_CLIENT_SECRET: required/,
    );
    expect(
      loadEnv(identityEnv, { ...base, GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 's3cr3t' })
        .OAUTH_PROVIDER,
    ).toBe('google');
  });

  it('never puts the secret in its errors', () => {
    const error = (() => {
      try {
        loadEnv(identityEnv, { ...base, GOOGLE_CLIENT_SECRET: 's3cr3t', OAUTH_REDIRECT_URL: 'x' });
      } catch (e) {
        return e as Error;
      }
      return null;
    })();

    expect(error?.message).not.toContain('s3cr3t');
  });

  it('takes an optional admin email, empty meaning none, and refuses a malformed one', () => {
    const dev = { ...base, NODE_ENV: 'development', OAUTH_PROVIDER: 'fake' };
    expect(loadEnv(identityEnv, dev).ADMIN_EMAIL).toBeUndefined();
    expect(loadEnv(identityEnv, { ...dev, ADMIN_EMAIL: '' }).ADMIN_EMAIL).toBeUndefined();
    expect(loadEnv(identityEnv, { ...dev, ADMIN_EMAIL: 'gm@example.com' }).ADMIN_EMAIL).toBe(
      'gm@example.com',
    );
    expect(() => loadEnv(identityEnv, { ...dev, ADMIN_EMAIL: 'not-an-email' })).toThrow(
      /ADMIN_EMAIL/,
    );
  });
});
