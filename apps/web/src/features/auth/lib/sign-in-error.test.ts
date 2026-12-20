import { describe, expect, it } from 'vitest';
import { signInErrorMessageId } from './sign-in-error';

describe('signInErrorMessageId', () => {
  it.each([
    ['SIGN_IN_CANCELLED', 'auth.signIn.error.SIGN_IN_CANCELLED'],
    ['SIGN_IN_EXPIRED', 'auth.signIn.error.SIGN_IN_EXPIRED'],
    ['EMAIL_NOT_VERIFIED', 'auth.signIn.error.EMAIL_NOT_VERIFIED'],
    ['SIGN_IN_FAILED', 'auth.signIn.error.SIGN_IN_FAILED'],
    ['SOMETHING_NEW', 'auth.signIn.error.SIGN_IN_FAILED'],
  ])('maps %s to its message', (code, id) => {
    expect(signInErrorMessageId(code)).toBe(id);
  });

  it('shows nothing without an error', () => {
    expect(signInErrorMessageId(null)).toBeNull();
  });
});
