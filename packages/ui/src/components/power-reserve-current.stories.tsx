import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { longUkrainian, phone } from '../../.storybook/decorators';
import { Button } from './button';
import { PowerReserveCurrent } from './power-reserve-current';

const meta = {
  title: 'Components/PowerReserveCurrent',
  component: PowerReserveCurrent,
  args: { level: 0, title: 'Fresh and ready' },
  argTypes: { level: { control: { type: 'range', min: 0, max: 5 } }, action: { control: false } },
  decorators: [phone],
} satisfies Meta<typeof PowerReserveCurrent>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Level0: Story = {};
export const Level1: Story = {
  args: {
    level: 1,
    title: 'I’m just getting started!',
    line: 'A real hero doesn’t fall after the first hit.',
  },
};
export const Level2: Story = {
  args: {
    level: 2,
    title: 'Okay, now it’s serious.',
    line: 'If I have to, I’ll show what I can do.',
  },
};
export const Level3: Story = {
  args: {
    level: 3,
    title: 'Even if it breaks me!',
    line: 'The cost doesn’t matter while people are safe.',
  },
};
export const Level4: Story = {
  args: { level: 4, title: 'For everyone I protect!', line: 'I have no right to lose.' },
};
export const Level5: Story = { args: { level: 5, title: 'Out of the fight' } };

export const WithAction: Story = {
  args: {
    level: 3,
    title: 'Even if it breaks me!',
    line: 'The cost doesn’t matter while people are safe.',
    action: (
      <Button variant="secondary" size="sm">
        Change
      </Button>
    ),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Change' })).toBeVisible();
  },
};

export const LongUkrainianText: Story = {
  args: { level: 1, title: longUkrainian.word, line: longUkrainian.text, lang: 'uk' },
};
