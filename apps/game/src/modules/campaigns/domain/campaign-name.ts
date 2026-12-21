import { InvalidCampaignNameError } from './errors.js';

/** Longest name, in Unicode code points (campaigns spec). */
export const CAMPAIGN_NAME_MAX = 80;

/** A campaign's name: trimmed, 1–80 code points, any language, need not be unique. */
export class CampaignName {
  private constructor(readonly value: string) {}

  static of(raw: string): CampaignName {
    const value = raw.trim();
    if (value.length === 0) throw new InvalidCampaignNameError('fill this in');
    if (codePoints(value) > CAMPAIGN_NAME_MAX) {
      throw new InvalidCampaignNameError(`at most ${CAMPAIGN_NAME_MAX.toString()} characters`);
    }
    return new CampaignName(value);
  }

  /** A name read back from storage, already checked when it was saved. */
  static restore(value: string): CampaignName {
    return new CampaignName(value);
  }
}

/** Length in code points, so a Cyrillic letter or an emoji counts once. */
function codePoints(text: string): number {
  return text.match(/./gsu)?.length ?? 0;
}
