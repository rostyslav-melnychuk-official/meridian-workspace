import type { ZodType } from 'zod';
import { apiRoutes } from './routes';

/** `connecting` before the first open, `live` while open, `reconnecting` after a drop, `closed` when the server refused. */
export type LiveStatus = 'connecting' | 'live' | 'reconnecting' | 'closed';

export interface LiveStreamHandlers<T> {
  /** A typed event. Events the schema doesn't know are ignored. */
  onEvent: (event: T) => void;
  onStatusChange?: (status: LiveStatus) => void;
  /** The connection came back after a drop: refetch what may have been missed. */
  onReconnect?: () => void;
}

export interface LiveConnection {
  close: () => void;
}

/**
 * Opens `/api/live/<stream>` (frontend-data §4). Each message's `data` is JSON parsed with the
 * stream's api-schema. `EventSource` reconnects by itself; this only reports it.
 */
export function openLiveStream<T>(
  stream: string,
  schema: ZodType<T>,
  { onEvent, onStatusChange, onReconnect }: LiveStreamHandlers<T>,
): LiveConnection {
  const source = new EventSource(apiRoutes.live(stream));
  let hasOpened = false;
  let status: LiveStatus = 'connecting';
  const setStatus = (next: LiveStatus) => {
    if (next === status) return;
    status = next;
    onStatusChange?.(next);
  };

  source.onopen = () => {
    if (hasOpened) onReconnect?.();
    hasOpened = true;
    setStatus('live');
  };
  source.onerror = () => {
    // CLOSED: the server answered with an error (e.g. 401) and the browser gave up.
    if (source.readyState === EventSource.CLOSED) setStatus('closed');
    else if (hasOpened) setStatus('reconnecting');
  };
  source.onmessage = (message: MessageEvent<string>) => {
    let data: unknown;
    try {
      data = JSON.parse(message.data);
    } catch {
      return;
    }
    const parsed = schema.safeParse(data);
    if (parsed.success) onEvent(parsed.data);
  };

  return {
    close: () => {
      source.close();
    },
  };
}
