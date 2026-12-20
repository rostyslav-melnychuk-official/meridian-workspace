import { SignInErrorCodeSchema, type SignInErrorCode } from '@meridian/api-schemas';
import type { MessageId } from '../../../shared/i18n';

const messageIds: Record<SignInErrorCode, MessageId> = {
  SIGN_IN_CANCELLED: 'auth.signIn.error.SIGN_IN_CANCELLED',
  SIGN_IN_EXPIRED: 'auth.signIn.error.SIGN_IN_EXPIRED',
  EMAIL_NOT_VERIFIED: 'auth.signIn.error.EMAIL_NOT_VERIFIED',
  SIGN_IN_FAILED: 'auth.signIn.error.SIGN_IN_FAILED',
};

/**
 * The message for the gateway's `?error=` code. No code → no message; an unknown code (a newer
 * gateway, a hand-edited link) → the generic failure.
 */
export function signInErrorMessageId(code: string | null): MessageId | null {
  if (code === null) return null;
  const parsed = SignInErrorCodeSchema.safeParse(code);
  return messageIds[parsed.success ? parsed.data : 'SIGN_IN_FAILED'];
}
