import { Metadata } from '@grpc/grpc-js';
import {
  Actor,
  ActorMissingError,
  actorMetadata,
  USER_ID_METADATA_KEY,
  USER_PERMISSIONS_METADATA_KEY,
} from '../auth/actor.js';

/**
 * The calling user, from the metadata the gateway set (ADR-019). Services trust it: only the
 * gateway can reach them. Throws `ActorMissingError` (`UNAUTHENTICATED`) without `x-user-id`.
 */
export function actorFromMetadata(metadata: Metadata): Actor {
  const userId = first(metadata, USER_ID_METADATA_KEY);
  if (!userId) throw new ActorMissingError();
  const permissions = (first(metadata, USER_PERMISSIONS_METADATA_KEY) ?? '')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  return new Actor(userId, permissions);
}

function first(metadata: Metadata, key: string): string | undefined {
  const [value] = metadata.get(key);
  if (value === undefined) return undefined;
  return typeof value === 'string' ? value : value.toString('utf8');
}

/** gRPC metadata carrying `actor` to another service (the inverse of `actorFromMetadata`). */
export function grpcMetadataOf(actor: Actor): Metadata {
  const metadata = new Metadata();
  for (const [key, value] of Object.entries(actorMetadata(actor))) metadata.set(key, value);
  return metadata;
}
