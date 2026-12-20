import { delay, http, HttpResponse } from 'msw';
import { aPingResponse } from '../fixtures';

/** The gateway as `pnpm dev:mock` sees it (frontend-testing): one handler per endpoint. */
export const handlers = [
  http.get('/api/ping', async () => {
    await delay(300);
    return HttpResponse.json(aPingResponse({ respondedAt: new Date().toISOString() }));
  }),
];
