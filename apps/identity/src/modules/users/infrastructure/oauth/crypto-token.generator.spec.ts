import { describe, expect, it } from 'vitest';
import { tokenGeneratorContract } from '../../application/ports/__contracts__/token-generator.contract.js';
import { CryptoTokenGenerator } from './crypto-token.generator.js';

tokenGeneratorContract(() => new CryptoTokenGenerator());

describe('CryptoTokenGenerator', () => {
  it('makes 43-character tokens, long enough for a PKCE verifier', () => {
    expect(new CryptoTokenGenerator().newToken()).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('hashes with sha256', () => {
    expect(new CryptoTokenGenerator().hash('abc')).toBe(
      'ungWv48Bz-pBQUDeXa4iI7ADYaOWF3qctBD_YfIAFa0',
    );
  });
});
