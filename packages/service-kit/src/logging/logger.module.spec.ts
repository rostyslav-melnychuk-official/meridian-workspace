import { Writable } from 'node:stream';
import pino from 'pino';
import { describe, expect, it } from 'vitest';
import { loggerParams, withoutQuery } from './logger.module.js';

describe('request log redaction', () => {
  it('never logs credentials or the page a request came from', () => {
    const lines: string[] = [];
    const stream = new Writable({
      write(chunk: Buffer, _enc, done) {
        lines.push(chunk.toString());
        done();
      },
    });
    const params = loggerParams('test', { LOG_LEVEL: 'info' });
    const options = params.pinoHttp as { redact: pino.LoggerOptions['redact'] };
    const logger = pino({ redact: options.redact }, stream);

    logger.info({
      req: {
        headers: {
          cookie: 'meridian_session=secret',
          authorization: 'Bearer secret',
          referer: 'https://meridian.example/join/secret',
          'user-agent': 'phone',
        },
      },
      res: { headers: { location: '/join/secret', 'content-type': 'text/html' } },
    });

    expect(lines.join('')).not.toContain('secret');
    expect(lines.join('')).toContain('phone');
  });
});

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
