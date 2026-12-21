import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { InviteCodeGenerator } from '../../application/ports/invite-code.generator.js';

/** 16 random bytes (128 bits) as base64url: 22 URL-safe characters. */
@Injectable()
export class CryptoInviteCodeGenerator extends InviteCodeGenerator {
  next(): string {
    return randomBytes(16).toString('base64url');
  }
}
