import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderUi } from '../../../test/render';
import { SignalCheck, type SignalCheckProps } from './SignalCheck';

const base: SignalCheckProps = {
  isLoading: false,
  isRefreshing: false,
  errorMessageId: null,
  correlationId: null,
  signal: undefined,
  onRetry: vi.fn(),
};

describe('SignalCheck', () => {
  it('shows skeletons while loading', () => {
    const { container } = renderUi(<SignalCheck {...base} isLoading />);

    expect(screen.getByRole('region', { name: 'Signal check' })).toHaveAttribute(
      'aria-busy',
      'true',
    );
    expect(container).toMatchSnapshot();
  });

  it('shows the answer and when it came', () => {
    const { container } = renderUi(
      <SignalCheck
        {...base}
        signal={{ message: 'pong', respondedAt: new Date('2026-12-20T18:30:05Z') }}
      />,
    );

    expect(screen.getByText('pong')).toHaveAttribute('lang', 'en');
    expect(screen.getByText(/Headquarters answered/)).toHaveTextContent(
      'Headquarters answered: “pong”',
    );
    expect(screen.getByText('Answered at 6:30:05 PM')).toBeInTheDocument();
    expect(container).toMatchSnapshot();
  });

  it('announces an error with its reference and retries on tap', async () => {
    const onRetry = vi.fn();
    const { container } = renderUi(
      <SignalCheck
        {...base}
        errorMessageId="error.SERVICE_UNAVAILABLE"
        correlationId="4bf92f35"
        onRetry={onRetry}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('The server is busy or restarting.');
    expect(screen.getByText('Error reference: 4bf92f35')).toBeInTheDocument();
    expect(container).toMatchSnapshot();

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('localization › Time format', () => {
    renderUi(
      <SignalCheck
        {...base}
        signal={{ message: 'pong', respondedAt: new Date('2026-12-20T18:30:05Z') }}
      />,
      { language: 'uk' },
    );

    expect(screen.getByText('Час відповіді: 18:30:05')).toBeInTheDocument();
  });
});
