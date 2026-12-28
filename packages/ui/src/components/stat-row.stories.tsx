import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { phone } from '../../.storybook/decorators';
import { StatRow } from './stat-row';
import type { Stat } from './stat-strip';

/** The sheet's four stats with these values. */
const stats = (...values: [number, number, number, number]): Stat[] => [
  { label: 'Brawler', value: values[0], icon: 'fist', accent: 'red' },
  { label: 'Stuntman', value: values[1], icon: 'leap', accent: 'blue' },
  { label: 'Tactician', value: values[2], icon: 'plan', accent: 'yellow' },
  { label: 'Symbol', value: values[3], icon: 'megaphone', accent: 'red' },
];

const meta = {
  title: 'Components/StatRow',
  component: StatRow,
  args: { stats: stats(1, 4, 2, -1) },
} satisfies Meta<typeof StatRow>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Each value comes with its stat's name for screen readers. */
export const MixedValues: Story = {
  play: async ({ canvas }) => {
    const names = canvas.getAllByRole('term').map((term) => term.textContent);
    const values = canvas.getAllByRole('definition').map((value) => value.textContent);
    await expect(names).toEqual(['Brawler', 'Stuntman', 'Tactician', 'Symbol']);
    await expect(values).toEqual(['+1', '+4', '+2', '−1']);
  },
};

export const Extremes: Story = { args: { stats: stats(-6, 6, -6, 6) } };

export const OnPhone: Story = {
  decorators: [phone],
  args: { stats: stats(-6, 6, 0, -1) },
  play: async ({ canvas }) => {
    const tops = canvas.getAllByRole('term').map((term) => term.getBoundingClientRect().top);
    await expect(new Set(tops).size).toBe(1);
  },
};
