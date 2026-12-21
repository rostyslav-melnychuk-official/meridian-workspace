import { DomainError } from '@meridian/service-kit';

/** No such campaign, or the actor isn't a member: the two look the same (ADR-020). */
export class CampaignNotFoundError extends DomainError {
  constructor() {
    super('not_found', 'CAMPAIGN_NOT_FOUND', 'There is no such campaign.');
  }
}

/** Only the campaign's GM may do this. */
export class CampaignGmRequiredError extends DomainError {
  constructor() {
    super('forbidden', 'CAMPAIGN_GM_REQUIRED', "Only the campaign's GM can do this.");
  }
}

/** No campaign has this invite code: it is unknown or was regenerated. */
export class InviteNotFoundError extends DomainError {
  constructor() {
    super('not_found', 'INVITE_NOT_FOUND', "This invite link doesn't work.");
  }
}

/** The user isn't a member of the campaign. */
export class MemberNotFoundError extends DomainError {
  constructor() {
    super('not_found', 'MEMBER_NOT_FOUND', "That user isn't a member of this campaign.");
  }
}

/** The GM can't leave or be removed: a campaign always has its GM. */
export class GmCannotLeaveError extends DomainError {
  constructor() {
    super('precondition', 'GM_CANNOT_LEAVE', "The GM can't leave their own campaign.");
  }
}

/** A campaign name that is blank or too long after trimming. */
export class InvalidCampaignNameError extends DomainError {
  constructor(reason: string) {
    super('invalid', 'VALIDATION_FAILED', `name: ${reason}`);
  }
}
