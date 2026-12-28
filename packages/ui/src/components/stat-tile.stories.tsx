import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { longUkrainian, phone } from '../../.storybook/decorators';
import { StatTile } from './stat-tile';

const meta = {
  title: 'Components/StatTile',
  component: StatTile,
  args: { label: 'Brawler', value: 1, icon: 'fist', accent: 'red' },
  argTypes: {
    accent: { control: 'inline-radio', options: ['red', 'blue', 'yellow'] },
    icon: { control: 'inline-radio', options: ['fist', 'leap', 'plan', 'megaphone'] },
    value: { control: { type: 'range', min: -6, max: 6 } },
    size: { control: 'inline-radio', options: ['md', 'lg'] },
  },
  render: (args) => (
    <div className="w-28">
      <StatTile {...args} />
    </div>
  ),
} satisfies Meta<typeof StatTile>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Fist: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('figure', { name: 'Brawler' })).toHaveTextContent('+1');
  },
};

export const Leap: Story = { args: { label: 'Stuntman', value: 4, icon: 'leap', accent: 'blue' } };

export const Plan: Story = {
  args: { label: 'Tactician', value: 2, icon: 'plan', accent: 'yellow' },
};

export const Megaphone: Story = { args: { label: 'Symbol', value: -1, icon: 'megaphone' } };

export const Lowest: Story = {
  args: { value: -6 },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('figure')).toHaveTextContent('−6');
  },
};

export const Zero: Story = { args: { value: 0 } };

export const Highest: Story = { args: { value: 6 } };

export const Large: Story = { args: { size: 'lg' } };

/** For `StatStrip`, which draws the frame. */
export const Borderless: Story = { args: { frame: 'none' } };

export const LongUkrainianLabel: Story = { args: { label: longUkrainian.word, lang: 'uk' } };

/** The four tiles in one row on a 360px phone, as on the sheet screen. */
export const RowOnPhone: Story = {
  decorators: [phone],
  render: () => (
    <div className="grid grid-cols-4 gap-2">
      <StatTile label="Brawler" value={1} icon="fist" accent="red" />
      <StatTile label="Stuntman" value={4} icon="leap" accent="blue" />
      <StatTile label="Tactician" value={2} icon="plan" accent="yellow" />
      <StatTile label="Symbol" value={-1} icon="megaphone" accent="red" />
    </div>
  ),
};
