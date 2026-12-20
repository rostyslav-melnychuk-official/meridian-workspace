import { describe, expect, it, vi } from 'vitest';
import type { ReadableSpan, SpanProcessor } from '@opentelemetry/sdk-trace';
import { RedactUrlQuerySpanProcessor, redactUrlQuery } from './redact-url-query.js';

describe('redactUrlQuery', () => {
  it('cuts the query off URLs and drops url.query, keeping the path', () => {
    const attributes: Record<string, unknown> = {
      'url.full': '/api/auth/google/callback?code=4/abc&state=xyz',
      'http.url': 'http://localhost:8080/api/auth/google/callback?code=4/abc#frag',
      'http.target': '/api/auth/google?returnTo=%2Faccount',
      'url.query': 'code=4/abc&state=xyz',
      'url.path': '/api/auth/google/callback',
      'http.route': '/api/auth/google/callback',
    };

    redactUrlQuery(attributes);

    expect(attributes).toEqual({
      'url.full': '/api/auth/google/callback',
      'http.url': 'http://localhost:8080/api/auth/google/callback',
      'http.target': '/api/auth/google',
      'url.path': '/api/auth/google/callback',
      'http.route': '/api/auth/google/callback',
    });
  });

  it('leaves URLs without a query alone', () => {
    const attributes: Record<string, unknown> = { 'url.full': '/api/me', 'http.status_code': 200 };

    redactUrlQuery(attributes);

    expect(attributes).toEqual({ 'url.full': '/api/me', 'http.status_code': 200 });
  });
});

describe('RedactUrlQuerySpanProcessor', () => {
  it('redacts a span before handing it to the next processor', () => {
    const seen: unknown[] = [];
    const next: SpanProcessor = {
      onStart: vi.fn(),
      onEnd: (span) => seen.push({ ...span.attributes }),
      forceFlush: () => Promise.resolve(),
      shutdown: () => Promise.resolve(),
    };
    const span = { attributes: { 'url.query': 'code=secret' } } as unknown as ReadableSpan;

    new RedactUrlQuerySpanProcessor(next).onEnd(span);

    expect(seen).toEqual([{}]);
  });
});
