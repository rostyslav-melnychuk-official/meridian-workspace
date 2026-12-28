import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { longUkrainian, onPage, phone } from '../../.storybook/decorators';
import { Banner } from './banner';

const meta = {
  title: 'Components/Banner',
  component: Banner,
  args: { children: 'Power reserve' },
  argTypes: {
    tone: { control: 'inline-radio', options: ['red', 'ink', 'ink-red'] },
    size: { control: 'inline-radio', options: ['md', 'lg'] },
    tilt: { control: 'inline-radio', options: ['none', 'left', 'right'] },
    as: { control: 'inline-radio', options: ['h1', 'h2', 'h3', 'h4', 'p'] },
  },
} satisfies Meta<typeof Banner>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Red: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('heading', { level: 2, name: 'Power reserve' })).toBeVisible();
  },
};

export const Ink: Story = { args: { tone: 'ink', children: 'Allies and enemies' } };

export const InkRed: Story = { args: { tone: 'ink-red', children: 'Signature moves' } };

export const Large: Story = { args: { size: 'lg', as: 'h1', children: 'Hero registry' } };

export const OnThePage: Story = { decorators: [onPage], args: { tilt: 'right' } };

export const LongUkrainianText: Story = {
  decorators: [phone],
  args: { lang: 'uk', children: longUkrainian.title },
};
