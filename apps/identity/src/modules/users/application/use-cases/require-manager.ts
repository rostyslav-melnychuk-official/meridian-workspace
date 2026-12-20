import { PermissionRequiredError, type Actor } from '@meridian/service-kit';
import { MANAGE_PERMISSIONS } from '../../domain/permission-grant.js';
import type { PermissionGrantRepository } from '../ports/permission-grant.repository.js';

/**
 * Listing users and changing grants need `identity.permission.manage`, read from identity's own
 * grants, not from the forwarded permissions, so a just-revoked manager can't act during the
 * gateway's cache window (ADR-019).
 */
export async function requireManager(
  actor: Actor,
  grants: PermissionGrantRepository,
): Promise<void> {
  const held = await grants.listForUser(actor.userId);
  if (!held.some((g) => g.permission === MANAGE_PERMISSIONS)) {
    throw new PermissionRequiredError(MANAGE_PERMISSIONS);
  }
}
