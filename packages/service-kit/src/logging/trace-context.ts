import { isSpanContextValid, trace } from '@opentelemetry/api';

/**
 * pino mixin: adds the active span's ids to every log line, so Grafana links logs and traces
 * (ADR-010). The trace id is Meridian's correlation id; nobody passes ids around by hand.
 */
export function traceContextMixin(): Record<string, string> {
  const context = trace.getActiveSpan()?.spanContext();
  if (!context || !isSpanContextValid(context)) return {};
  return {
    trace_id: context.traceId,
    span_id: context.spanId,
    trace_flags: `0${context.traceFlags.toString(16)}`,
  };
}
