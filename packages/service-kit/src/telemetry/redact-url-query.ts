import type { Context } from '@opentelemetry/api';
import type { ReadableSpan, Span, SpanProcessor } from '@opentelemetry/sdk-trace';

/** Attributes that carry a whole URL: their query is cut off. */
const URL_ATTRIBUTES = ['url.full', 'http.url', 'http.target', 'url.original'] as const;
/** Attributes that are only the query: dropped. */
const QUERY_ATTRIBUTES = ['url.query'] as const;

/**
 * Removes URL query strings from every span before export (ADR-010). Queries can carry secrets
 * nobody should find in Tempo, such as the OAuth `code` and `state` of the sign-in callback, and
 * nothing in Meridian needs them in a trace: the route and path are kept.
 */
export class RedactUrlQuerySpanProcessor implements SpanProcessor {
  constructor(private readonly next: SpanProcessor) {}

  onStart(span: Span, parentContext: Context): void {
    this.next.onStart(span, parentContext);
  }

  onEnd(span: ReadableSpan): void {
    redactUrlQuery(span.attributes);
    this.next.onEnd(span);
  }

  forceFlush(): Promise<void> {
    return this.next.forceFlush();
  }

  shutdown(): Promise<void> {
    return this.next.shutdown();
  }
}

/** Redacts in place; exported for tests. */
export function redactUrlQuery(attributes: Record<string, unknown>): void {
  for (const key of QUERY_ATTRIBUTES) {
    // eslint-disable-next-line @typescript-eslint/no-dynamic-delete -- fixed list of keys
    delete attributes[key];
  }
  for (const key of URL_ATTRIBUTES) {
    const value = attributes[key];
    if (typeof value !== 'string') continue;
    const cut = value.search(/[?#]/);
    if (cut !== -1) attributes[key] = value.slice(0, cut);
  }
}
