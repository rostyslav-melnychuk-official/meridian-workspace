import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { TokenGenerator } from '../../application/ports/token-generator.js';

/** 32 random bytes as base64url (43 characters, also a valid PKCE verifier); sha256 to store. */
@Injectable()
export class CryptoTokenGenerator extends TokenGenerator {
  newToken(): string {
    return randomBytes(32).toString('base64url');
  }

  hash(token: string): string {
    return createHash('sha256').update(token).digest('base64url');
  }
}
