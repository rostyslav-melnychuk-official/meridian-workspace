import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { onPage, phone } from '../../.storybook/decorators';
import { StatStrip, type Stat } from './stat-strip';

/** The sheet's four stats with these values. */
const stats = (...values: [number, number, number, number]): Stat[] => [
  { label: 'Brawler', value: values[0], icon: 'fist', accent: 'red' },
  { label: 'Stuntman', value: values[1], icon: 'leap', accent: 'blue' },
  { label: 'Tactician', value: values[2], icon: 'plan', accent: 'yellow' },
  { label: 'Symbol', value: values[3], icon: 'megaphone', accent: 'red' },
];

const meta = {
  title: 'Components/StatStrip',
  component: StatStrip,
  args: { stats: stats(1, 4, 2, -1) },
} satisfies Meta<typeof StatStrip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const MixedValues: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole('figure')).toHaveLength(4);
    await expect(canvas.getByRole('figure', { name: 'Symbol' })).toHaveTextContent('−1');
  },
};

export const Extremes: Story = { args: { stats: stats(-6, 6, -6, 6) } };

export const OnThePage: Story = { decorators: [onPage] };

/** Still one row on a 360px phone, with nothing cut off. */
export const OnPhone: Story = {
  decorators: [phone],
  args: { stats: stats(-6, 6, 0, -1) },
  play: async ({ canvas }) => {
    const tiles = canvas.getAllByRole('figure');
    const tops = tiles.map((tile) => tile.getBoundingClientRect().top);
    await expect(new Set(tops).size).toBe(1);
    for (const tile of tiles) await expect(tile.scrollWidth).toBeLessThanOrEqual(tile.clientWidth);
  },
};
