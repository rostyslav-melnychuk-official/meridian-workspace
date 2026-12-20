import type { Decorator } from '@storybook/react-vite';

/** Renders the story in a 360px column, the phone design width. */
export const phone: Decorator = (Story) => (
  <div className="max-w-phone">
    <Story />
  </div>
);

/** Renders the story on the black spattered page instead of paper. */
export const onPage: Decorator = (Story) => (
  <div className="surface-page p-6">
    <Story />
  </div>
);

/** Long Ukrainian text, for wrapping checks (vault and player content is shown as written). */
export const longUkrainian = {
  word: 'Найелектрокардіографічніший',
  title: 'Ґрунтовна історія Їжачка, якого всі вважали невразливим захисником Меридіану',
  text: 'Тіло виділяє чорнила — ними я малюю. Сімʼя невідома; кажуть, що його знайшли біля старої друкарні на околиці міста, серед розсипаних літер і плям фарби.',
};
