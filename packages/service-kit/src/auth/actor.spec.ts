import { Metadata, status } from '@grpc/grpc-js';
import { describe, expect, it } from 'vitest';
import { actorFromMetadata, grpcMetadataOf } from '../grpc/actor-from-metadata.js';
import { toGrpcError, ERROR_CODE_METADATA_KEY } from '../grpc/grpc-exception.filter.js';
import { Actor, actorMetadata, PermissionRequiredError } from './actor.js';

function metadataOf(values: Record<string, string>): Metadata {
  const metadata = new Metadata();
  for (const [k, v] of Object.entries(values)) metadata.set(k, v);
  return metadata;
}

describe('Actor', () => {
  it("access-control › Caller's permissions reach the service (round trip through metadata)", () => {
    const sent = new Actor('user-1', ['character.sheet.create']);
    const received = actorFromMetadata(metadataOf(actorMetadata(sent)));
    expect(received.userId).toBe('user-1');
    expect(received.can('character.sheet.create')).toBe(true);
    expect(received.can('character.sheet.delete')).toBe(false);
  });

  it('drops unknown permission names', () => {
    const actor = actorFromMetadata(
      metadataOf({
        'x-user-id': 'u',
        'x-user-permissions': 'gone.old.thing, activity.history.read',
      }),
    );
    expect([...actor.permissions]).toEqual(['activity.history.read']);
  });

  it('has no permissions when the header is absent or empty', () => {
    expect(actorFromMetadata(metadataOf({ 'x-user-id': 'u' })).permissions.size).toBe(0);
    expect(actorMetadata(new Actor('u'))['x-user-permissions']).toBe('');
  });

  it('refuses a call without x-user-id as unauthenticated', () => {
    expect(() => actorFromMetadata(new Metadata())).toThrow(
      expect.objectContaining({ kind: 'unauthenticated', code: 'NOT_AUTHENTICATED' }),
    );
  });

  it('access-control › Request without the permission is refused (PERMISSION_REQUIRED naming it)', () => {
    const actor = new Actor('u', []);
    expect(() => {
      actor.require('character.sheet.create');
    }).toThrow(PermissionRequiredError);
    try {
      actor.require('character.sheet.create');
    } catch (err) {
      const reply = toGrpcError(err);
      expect(reply.code).toBe(status.PERMISSION_DENIED);
      expect(reply.metadata.get(ERROR_CODE_METADATA_KEY)).toEqual(['PERMISSION_REQUIRED']);
      expect(reply.details).toContain('character.sheet.create');
    }
    expect(() => {
      new Actor('u', ['character.sheet.create']).require('character.sheet.create');
    }).not.toThrow();
  });

  it('builds gRPC metadata from an actor', () => {
    const actor = actorFromMetadata(grpcMetadataOf(new Actor('u', ['activity.history.read'])));
    expect([actor.userId, [...actor.permissions]]).toEqual(['u', ['activity.history.read']]);
  });
});
