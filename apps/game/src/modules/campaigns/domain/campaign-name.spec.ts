import { describe, expect, it } from 'vitest';
import { CampaignName } from './campaign-name.js';

describe('CampaignName', () => {
  it('campaigns › Campaign name is checked', () => {
    for (const bad of ['', '   ', 'я'.repeat(81)]) {
      expect(() => CampaignName.of(bad)).toThrow(
        expect.objectContaining({ kind: 'invalid', code: 'VALIDATION_FAILED' }),
      );
    }
    expect(CampaignName.of('я'.repeat(80)).value).toHaveLength(80);
  });

  it('campaigns › Ukrainian campaign name is kept as written', () => {
    expect(CampaignName.of('  Нові герої  ').value).toBe('Нові герої');
  });

  it('counts code points, so 80 emoji fit', () => {
    expect(() => CampaignName.of('🦸'.repeat(80))).not.toThrow();
    expect(() => CampaignName.of('🦸'.repeat(81))).toThrow();
  });
});
