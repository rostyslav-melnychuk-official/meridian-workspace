import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderUi } from '../../../test/render';
import { SignInScreen, type SignInScreenProps } from './SignInScreen';

const base: SignInScreenProps = { errorMessageId: null, isRedirecting: false, onSignIn: vi.fn() };

describe('SignInScreen', () => {
  it('offers Google sign-in', async () => {
    const onSignIn = vi.fn();
    const { container } = renderUi(<SignInScreen {...base} onSignIn={onSignIn} />);

    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(container).toMatchSnapshot();

    await userEvent.click(screen.getByRole('button', { name: 'Sign in with Google' }));
    expect(onSignIn).toHaveBeenCalledOnce();
  });

  it('blocks a second tap while on the way to Google', () => {
    const { container } = renderUi(<SignInScreen {...base} isRedirecting />);

    expect(screen.getByRole('button', { name: 'Sign in with Google' })).toBeDisabled();
    expect(container).toMatchSnapshot();
  });

  it.each([
    ['auth.signIn.error.SIGN_IN_CANCELLED', 'Sign-in was cancelled.'],
    ['auth.signIn.error.SIGN_IN_EXPIRED', 'That sign-in took too long or was already used.'],
    ['auth.signIn.error.EMAIL_NOT_VERIFIED', 'Your Google account’s email isn’t verified.'],
    ['auth.signIn.error.SIGN_IN_FAILED', 'Sign-in failed.'],
  ] as const)('announces %s', (id, text) => {
    const { container } = renderUi(<SignInScreen {...base} errorMessageId={id} />);

    expect(screen.getByRole('alert')).toHaveTextContent(text);
    expect(screen.getByRole('button', { name: 'Sign in with Google' })).toBeEnabled();
    expect(container).toMatchSnapshot();
  });
});
