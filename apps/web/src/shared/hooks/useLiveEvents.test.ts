import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { FakeEventSource, installFakeEventSource } from '../../test/fake-event-source';
import { useLiveEvents } from './useLiveEvents';

const EventSchema = z.object({ sheetId: z.string() });

describe('useLiveEvents', () => {
  beforeEach(() => {
    installFakeEventSource();
  });

  it('passes events to the latest handler and returns the connection state', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { result, rerender } = renderHook(
      ({ onEvent }) => useLiveEvents('table', EventSchema, onEvent),
      { initialProps: { onEvent: first } },
    );
    expect(result.current).toBe('connecting');

    act(() => {
      FakeEventSource.latest.open();
    });
    rerender({ onEvent: second });
    act(() => {
      FakeEventSource.latest.emit({ sheetId: 's1' });
    });

    expect(result.current).toBe('live');
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith({ sheetId: 's1' });
    // A new handler doesn't reopen the connection.
    expect(FakeEventSource.instances).toHaveLength(1);
  });

  it('calls onReconnect when a dropped connection comes back', () => {
    const onReconnect = vi.fn();
    const { result } = renderHook(() =>
      useLiveEvents('table', EventSchema, vi.fn(), { onReconnect }),
    );

    act(() => {
      FakeEventSource.latest.open();
      FakeEventSource.latest.drop();
    });
    expect(result.current).toBe('reconnecting');
    act(() => {
      FakeEventSource.latest.open();
    });

    expect(onReconnect).toHaveBeenCalledOnce();
  });

  it('closes the connection on unmount and opens none while disabled', () => {
    const { unmount } = renderHook(() => useLiveEvents('table', EventSchema, vi.fn()));
    const source = FakeEventSource.latest;
    unmount();
    renderHook(() => useLiveEvents('other', EventSchema, vi.fn(), { enabled: false }));

    expect(source.readyState).toBe(FakeEventSource.CLOSED);
    expect(FakeEventSource.instances).toHaveLength(1);
  });
});
