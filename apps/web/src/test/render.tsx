import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, renderHook, type RenderOptions } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import type { Language } from '../shared/i18n';
import { TestIntlProvider } from './TestIntlProvider';

/** Feature UI: plain props, the catalogue, and a router for links. No query client on purpose. */
export function renderUi(
  ui: ReactElement,
  { language, ...options }: RenderOptions & { language?: Language } = {},
) {
  return render(ui, {
    wrapper: ({ children }) => (
      <MemoryRouter>
        <TestIntlProvider {...(language && { language })}>{children}</TestIntlProvider>
      </MemoryRouter>
    ),
    ...options,
  });
}

/** A fresh cache per test, with no retries, so failures show at once. */
export function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
  });
}

/**
 * Hooks: a QueryClientProvider, a router (at `url`, default `/`) and the catalogue around
 * `renderHook`.
 */
export function renderHookWithClient<Result, Props>(
  hook: (props: Props) => Result,
  {
    queryClient = createTestQueryClient(),
    url = '/',
  }: { queryClient?: QueryClient; url?: string } = {},
) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[url]}>
        <TestIntlProvider>{children}</TestIntlProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
  return { ...renderHook(hook, { wrapper }), queryClient };
}
