import type { FullConfig } from '@playwright/test';

/** Fails fast with the command to run when the stack isn't up, instead of every test timing out. */
export default async function globalSetup(config: FullConfig): Promise<void> {
  const baseURL = config.projects[0]?.use.baseURL ?? 'http://localhost:8080';
  try {
    const res = await fetch(new URL('/healthz', baseURL), { signal: AbortSignal.timeout(5000) });
    if (res.ok) return;
    throw new Error(`edge answered ${res.status}`);
  } catch (err) {
    throw new Error(
      `The stack isn't reachable at ${baseURL} (${String(err)}). Start it from the repo root with ` +
        '`pnpm stack --profile e2e up -d --build --wait`.',
      { cause: err },
    );
  }
}
