import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import './index.css';

async function enableMocking() {
  // `pnpm dev:mock`: the gateway is answered by MSW (frontend-testing). Never in a build.
  if (import.meta.env.MODE !== 'mock') return;
  const { network } = await import('virtual:msw');
  const { handlers } = await import('./test/msw/handlers');
  network.configure({ handlers });
  await network.enable();
}

const root = document.getElementById('root');
if (!root) throw new Error('#root is missing from index.html');

await enableMocking();
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
