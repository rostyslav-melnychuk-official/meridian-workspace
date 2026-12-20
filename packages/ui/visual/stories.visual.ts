import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

interface IndexEntry {
  id: string;
  type: 'story' | 'docs';
  tags?: string[];
}

// Every story in the static build, except those tagged `!visual` (e.g. nothing stable to show).
const index = JSON.parse(
  readFileSync(join(import.meta.dirname, '..', 'storybook-static', 'index.json'), 'utf8'),
) as { entries: Record<string, IndexEntry> };
const stories = Object.values(index.entries).filter(
  (entry) => entry.type === 'story' && !entry.tags?.includes('!visual'),
);

const viewports = [
  { name: 'phone', width: 360, height: 740 },
  { name: 'desktop', width: 1280, height: 800 },
];

for (const viewport of viewports) {
  test.describe(viewport.name, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    for (const story of stories) {
      test(story.id, async ({ page }) => {
        await page.goto(`/iframe.html?id=${story.id}&viewMode=story`);
        // Wait for the story (and its play function) to finish, then for the self-hosted fonts.
        const phase = await page.waitForFunction(() => {
          const preview = (
            window as { __STORYBOOK_PREVIEW__?: { currentRender?: { phase?: string } } }
          ).__STORYBOOK_PREVIEW__;
          const current = preview?.currentRender?.phase;
          return (
            (current === 'finished' || current === 'errored' || current === 'aborted') && current
          );
        });
        expect(await phase.jsonValue(), 'story rendered and its play function passed').toBe(
          'finished',
        );
        await page.evaluate(() => document.fonts.ready);
        await page.waitForLoadState('networkidle');
        await expect(page).toHaveScreenshot(`${story.id}-${viewport.name}.png`, { fullPage: true });
      });
    }
  });
}
