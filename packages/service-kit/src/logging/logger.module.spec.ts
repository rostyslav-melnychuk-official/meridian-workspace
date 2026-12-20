import { describe, expect, it } from 'vitest';
import { withoutQuery } from './logger.module.js';

describe('withoutQuery', () => {
  it('logs the path of a request, not its query', () => {
    const logged = withoutQuery({
      id: 1,
      method: 'GET',
      url: '/api/auth/google/callback?state=s&code=4/secret&iss=https://accounts.google.com',
      query: { state: 's', code: '4/secret' },
      params: { splat: ['auth', 'google', 'callback'] },
    });

    expect(logged).toEqual({
      id: 1,
      method: 'GET',
      url: '/api/auth/google/callback',
      params: { splat: ['auth', 'google', 'callback'] },
    });
    expect(JSON.stringify(logged)).not.toContain('secret');
  });

  it('keeps a URL without a query as it is', () => {
    expect(withoutQuery({ method: 'GET', url: '/api/me' })).toEqual({
      method: 'GET',
      url: '/api/me',
    });
  });
});
