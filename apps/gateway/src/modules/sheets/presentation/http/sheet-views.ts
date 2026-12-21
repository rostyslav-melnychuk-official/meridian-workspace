import type { SheetAssignee, SheetDetail, SheetSummary } from '@meridian/api-schemas';
import type { Actor } from '@meridian/service-kit';
import { Injectable } from '@nestjs/common';
import type {
  GameSheet,
  GameSheetAssignee,
  GameSheetSummary,
} from '../../../../infrastructure/game/character.client.js';
import { IdentityClient } from '../../../../infrastructure/identity/identity.client.js';
import { UNKNOWN_USER } from '../../../../presentation/http/profiles.js';

type Profiles = Map<string, { displayName: string; avatarUrl?: string | undefined }>;

/**
 * Read-only composition: what `game` answered, with the assignee's name and avatar from identity
 * (GetUserProfiles, skipped when no sheet has an assignee). Never an email.
 */
@Injectable()
export class SheetViews {
  constructor(private readonly identity: IdentityClient) {}

  async detail(actor: Actor, sheet: GameSheet): Promise<SheetDetail> {
    const profiles = await this.profilesOf(actor, [sheet.assignee]);
    return { ...sheet, assignee: withProfile(sheet.assignee, profiles) };
  }

  async list(actor: Actor, sheets: GameSheetSummary[]): Promise<SheetSummary[]> {
    const profiles = await this.profilesOf(
      actor,
      sheets.map((s) => s.assignee),
    );
    return sheets.map((s) => ({ ...s, assignee: withProfile(s.assignee, profiles) }));
  }

  private async profilesOf(
    actor: Actor,
    assignees: (GameSheetAssignee | null)[],
  ): Promise<Profiles> {
    const ids = [...new Set(assignees.flatMap((a) => (a ? [a.userId] : [])))];
    if (ids.length === 0) return new Map();
    const profiles = await this.identity.getUserProfiles(actor, ids);
    return new Map(profiles.map((p) => [p.id, p]));
  }
}

function withProfile(assignee: GameSheetAssignee | null, profiles: Profiles): SheetAssignee | null {
  if (!assignee) return null;
  const profile = profiles.get(assignee.userId);
  return {
    userId: assignee.userId,
    displayName: profile?.displayName ?? UNKNOWN_USER,
    ...(profile?.avatarUrl ? { avatarUrl: profile.avatarUrl } : {}),
    isMember: assignee.isMember,
  };
}
