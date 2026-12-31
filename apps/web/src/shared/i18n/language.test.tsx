import { fireEvent, render, screen } from '@testing-library/react';
import { FormattedMessage } from 'react-intl';
import { describe, expect, it, vi } from 'vitest';
import { AppIntlProvider } from './AppIntlProvider';
import { LANGUAGE_STORAGE_KEY, resolveLanguage, type Language } from './language';
import { useLanguage } from './language-context';

function Probe() {
  const { setLanguage } = useLanguage();
  return (
    <button
      type="button"
      onClick={() => {
        setLanguage('uk');
      }}
    >
      <FormattedMessage id="auth.menu.signIn" />
    </button>
  );
}

/** Opens the app as a browser preferring `languages` would. */
function openApp(...languages: string[]) {
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(languages);
  return render(
    <AppIntlProvider>
      <Probe />
    </AppIntlProvider>,
  );
}

function expectShownIn(language: Language) {
  expect(screen.getByText(language === 'uk' ? 'Увійти' : 'Sign in')).toBeInTheDocument();
  expect(document.documentElement.lang).toBe(language);
}

describe('first visit', () => {
  it('localization › Ukrainian browser', () => {
    openApp('uk-UA', 'en-US');
    expectShownIn('uk');
  });

  it('localization › Ukrainian further down the list', () => {
    openApp('de-DE', 'uk', 'en');
    expectShownIn('uk');
  });

  it('localization › Unsupported browser language', () => {
    openApp('de-DE');
    expectShownIn('en');
  });

  it('ignores a stored value that is not a language', () => {
    expect(resolveLanguage('fr', ['uk'])).toBe('uk');
    expect(resolveLanguage('toString', [])).toBe('en');
  });
});

describe('the choice on this device', () => {
  it('localization › Choice survives a reload and sign-out', () => {
    const first = openApp('en-US');
    fireEvent.click(screen.getByRole('button'));
    expectShownIn('uk');

    // Sign-out and reload are both a full page load: only storage carries over.
    first.unmount();
    openApp('en-US');
    expectShownIn('uk');
  });

  it('localization › Another device is unaffected', () => {
    // Another device is another browser storage, so it starts empty.
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, 'uk');
    window.localStorage.clear();
    openApp('en-US');
    expectShownIn('en');
  });

  it('localization › Browser refuses to remember', () => {
    const blocked = () => {
      throw new DOMException('blocked', 'SecurityError');
    };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked);
    openApp('en-US');

    fireEvent.click(screen.getByRole('button'));

    expectShownIn('uk');
  });
});
