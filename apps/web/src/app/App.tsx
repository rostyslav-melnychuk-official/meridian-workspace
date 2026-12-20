import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { RouterProvider } from 'react-router';
import { AppIntlProvider } from '../shared/i18n';
import { createQueryClient } from './query-client';
import { createAppRouter } from './router';

/** Providers around the router: server-state cache, UI texts. */
export function App({ queryClient: given }: { queryClient?: QueryClient }) {
  const [queryClient] = useState(() => given ?? createQueryClient());
  const [router] = useState(createAppRouter);
  return (
    <QueryClientProvider client={queryClient}>
      <AppIntlProvider>
        <RouterProvider router={router} />
      </AppIntlProvider>
    </QueryClientProvider>
  );
}
