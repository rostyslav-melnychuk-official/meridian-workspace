import { describe, expect, it } from 'vitest';
import { CryptoInviteCodeGenerator } from './crypto-invite-code.generator.js';

describe('CryptoInviteCodeGenerator', () => {
  it('makes 22 URL-safe characters, unique across 10 000 codes', () => {
    const generator = new CryptoInviteCodeGenerator();
    const codes = Array.from({ length: 10_000 }, () => generator.next());

    for (const code of codes) expect(code).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(new Set(codes).size).toBe(codes.length);
  });
});
