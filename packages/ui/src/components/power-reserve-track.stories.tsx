import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent } from 'storybook/test';
import { longUkrainian, phone } from '../../.storybook/decorators';
import { PowerReserveTrack, type PowerReserveTrackProps } from './power-reserve-track';

const levels = [
  { title: 'Fresh and ready' },
  { title: 'I’m just getting started!', line: 'A real hero doesn’t fall after the first hit.' },
  { title: 'Okay, now it’s serious.', line: 'If I have to, I’ll show what I can do.' },
  { title: 'Even if it breaks me!', line: 'The cost doesn’t matter while people are safe.' },
  { title: 'For everyone I protect!', line: 'I have no right to lose.' },
  { title: 'Out of the fight' },
];

/** Keeps the level in state, so the interactive stories behave like the sheet screen. */
function Controlled(args: PowerReserveTrackProps) {
  const [level, setLevel] = useState(args.level);
  const onSelect = args.onSelect;
  return (
    <PowerReserveTrack
      {...args}
      level={level}
      onSelect={
        onSelect &&
        ((next) => {
          setLevel(next);
          onSelect(next);
        })
      }
    />
  );
}

const meta = {
  title: 'Components/PowerReserveTrack',
  component: PowerReserveTrack,
  args: { level: 0, levels, label: 'Power reserve' },
  argTypes: { level: { control: { type: 'range', min: 0, max: 5 } } },
  decorators: [phone],
  render: (args) => <Controlled {...args} />,
} satisfies Meta<typeof PowerReserveTrack>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Level0: Story = {
  play: async ({ canvas }) => {
    const list = canvas.getByRole('list', { name: 'Power reserve' });
    await expect(list.querySelector('[aria-current="step"]')).toHaveTextContent('Fresh and ready');
    await expect(canvas.queryByRole('radio')).toBeNull();
  },
};
export const Level1: Story = { args: { level: 1 } };
export const Level2: Story = { args: { level: 2 } };
export const Level3: Story = { args: { level: 3 } };
export const Level4: Story = { args: { level: 4 } };
export const Level5: Story = { args: { level: 5 } };

export const Interactive: Story = {
  args: { level: 1, onSelect: fn() },
  play: async ({ args, canvas }) => {
    const group = canvas.getByRole('radiogroup', { name: 'Power reserve' });
    await expect(group).toBeInTheDocument();
    await userEvent.click(canvas.getByRole('radio', { name: /Okay, now it’s serious/ }));
    await expect(args.onSelect).toHaveBeenLastCalledWith(2);
    await expect(canvas.getByRole('radio', { name: /Okay, now it’s serious/ })).toBeChecked();
  },
};

export const InteractiveKeyboard: Story = {
  args: { level: 2, onSelect: fn() },
  play: async ({ args, canvas }) => {
    const current = canvas.getByRole('radio', { checked: true });
    await expect(current).toHaveAttribute('tabindex', '0');
    current.focus();
    await userEvent.keyboard('{ArrowDown}');
    await expect(args.onSelect).toHaveBeenLastCalledWith(3);
    await expect(canvas.getByRole('radio', { name: /Even if it breaks me/ })).toHaveFocus();
    await userEvent.keyboard('{End}');
    await expect(args.onSelect).toHaveBeenLastCalledWith(5);
    await userEvent.keyboard('{Home}');
    await expect(args.onSelect).toHaveBeenLastCalledWith(0);
    // Back to level 2 for the screenshot.
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    await expect(canvas.getByRole('radio', { checked: true })).toHaveAccessibleName(
      /Okay, now it’s serious/,
    );
  },
};

export const InteractiveDisabled: Story = {
  args: { level: 3, onSelect: fn(), disabled: true },
  play: async ({ canvas }) => {
    for (const radio of canvas.getAllByRole('radio')) await expect(radio).toBeDisabled();
  },
};

export const LongUkrainianText: Story = {
  args: {
    level: 1,
    levels: levels.map(() => ({ title: longUkrainian.word, line: longUkrainian.text })),
    lang: 'uk',
  },
};
