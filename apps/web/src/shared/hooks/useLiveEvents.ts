import { useEffect, useRef, useState } from 'react';
import type { ZodType } from 'zod';
import { openLiveStream, type LiveStatus } from '../api/live';

export interface UseLiveEventsOptions {
  /** After a dropped connection comes back: invalidate the queries the stream keeps fresh. */
  onReconnect?: () => void;
  /** Off while the screen doesn't need the stream (e.g. no data loaded yet). */
  enabled?: boolean;
}

/**
 * Subscribes to `/api/live/<stream>` while mounted (frontend-data §4). The handler writes into
 * the query cache; the hook only returns the connection state for a "live" badge.
 */
export function useLiveEvents<T>(
  stream: string,
  schema: ZodType<T>,
  onEvent: (event: T) => void,
  { onReconnect, enabled = true }: UseLiveEventsOptions = {},
): LiveStatus {
  // Tagged with the stream it belongs to, so switching streams reads as `connecting` at once.
  const [state, setState] = useState<{ stream: string; status: LiveStatus }>({
    stream,
    status: 'connecting',
  });
  // The latest callbacks, without reopening the connection when they change.
  const handlers = useRef({ onEvent, onReconnect });
  useEffect(() => {
    handlers.current = { onEvent, onReconnect };
  });

  useEffect(() => {
    if (!enabled) return;
    const connection = openLiveStream(stream, schema, {
      onEvent: (event) => {
        handlers.current.onEvent(event);
      },
      onReconnect: () => handlers.current.onReconnect?.(),
      onStatusChange: (status) => {
        setState({ stream, status });
      },
    });
    return () => {
      connection.close();
    };
  }, [stream, schema, enabled]);

  return enabled && state.stream === stream ? state.status : 'connecting';
}
