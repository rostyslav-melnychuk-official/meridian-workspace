import { describe, expect, it } from 'vitest';
import type { TokenGenerator } from '../token-generator.js';

/** Behaviour every TokenGenerator has (backend-testing). */
export function tokenGeneratorContract(make: () => TokenGenerator): void {
  describe('TokenGenerator contract', () => {
    it('makes a different URL-safe token every time', () => {
      const tokens = make();
      const a = tokens.newToken();
      const b = tokens.newToken();

      expect(a).not.toBe(b);
      expect(a).toMatch(/^[A-Za-z0-9_\-()]+$/);
    });

    it('hashes the same token the same way, and different tokens differently', () => {
      const tokens = make();

      expect(tokens.hash('a')).toBe(tokens.hash('a'));
      expect(tokens.hash('a')).not.toBe(tokens.hash('b'));
      expect(tokens.hash('a')).not.toBe('a');
    });
  });
}
