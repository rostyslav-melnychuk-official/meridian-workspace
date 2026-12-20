import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { FakeEventSource, installFakeEventSource } from '../../test/fake-event-source';
import { openLiveStream } from './live';

const EventSchema = z.object({ type: z.literal('sheet.changed'), sheetId: z.string() });

describe('openLiveStream', () => {
  beforeEach(() => {
    installFakeEventSource();
  });

  it('opens /api/live/<stream> and hands over events that match the schema', () => {
    const onEvent = vi.fn();
    openLiveStream('table', EventSchema, { onEvent });

    FakeEventSource.latest.open();
    FakeEventSource.latest.emit({ type: 'sheet.changed', sheetId: 's1' });

    expect(FakeEventSource.latest.url).toBe('/api/live/table');
    expect(onEvent).toHaveBeenCalledWith({ type: 'sheet.changed', sheetId: 's1' });
  });

  it('ignores unknown event types and data that is not JSON', () => {
    const onEvent = vi.fn();
    openLiveStream('table', EventSchema, { onEvent });

    FakeEventSource.latest.emit({ type: 'something.new', sheetId: 's1' });
    FakeEventSource.latest.emit('not json');

    expect(onEvent).not.toHaveBeenCalled();
  });

  it('reports live, reconnecting and the reconnect itself', () => {
    const onStatusChange = vi.fn();
    const onReconnect = vi.fn();
    openLiveStream('table', EventSchema, { onEvent: vi.fn(), onStatusChange, onReconnect });
    const source = FakeEventSource.latest;

    source.open();
    source.drop();
    source.open();

    expect(onStatusChange.mock.calls.flat()).toEqual(['live', 'reconnecting', 'live']);
    expect(onReconnect).toHaveBeenCalledOnce();
  });

  it('reports closed when the server refuses the stream', () => {
    const onStatusChange = vi.fn();
    openLiveStream('table', EventSchema, { onEvent: vi.fn(), onStatusChange });

    FakeEventSource.latest.fail();

    expect(onStatusChange).toHaveBeenCalledWith('closed');
  });

  it('closes the connection', () => {
    const connection = openLiveStream('table', EventSchema, { onEvent: vi.fn() });

    connection.close();

    expect(FakeEventSource.latest.readyState).toBe(FakeEventSource.CLOSED);
  });
});
