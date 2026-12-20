import type { Preview } from '@storybook/react-vite';
import './storybook.css';

const preview: Preview = {
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    // Story tests fail on any axe violation (ADR-017).
    a11y: { test: 'error' },
    backgrounds: {
      options: {
        paper: { name: 'Paper', value: '#f3e5d8' },
        page: { name: 'Page', value: '#0c0c0c' },
      },
    },
    controls: { matchers: { color: /(background|color)$/i } },
  },
  initialGlobals: { backgrounds: { value: 'paper' } },
};

export default preview;
