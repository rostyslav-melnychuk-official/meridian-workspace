import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent } from 'storybook/test';
import { longUkrainian, phone } from '../../.storybook/decorators';
import { Checkbox } from './checkbox';

const meta = {
  title: 'Components/Checkbox',
  component: Checkbox,
  args: { onCheckedChange: fn() },
  render: (args) => (
    <div className="flex items-center gap-4">
      <Checkbox id="reserve-1" {...args} />
      <label htmlFor="reserve-1" className="font-display text-xl font-extrabold uppercase italic">
        Just getting started!
      </label>
    </div>
  ),
} satisfies Meta<typeof Checkbox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Unchecked: Story = {
  play: async ({ args, canvas }) => {
    const box = canvas.getByRole('checkbox', { name: 'Just getting started!' });
    await userEvent.click(box);
    await expect(box).toBeChecked();
    await expect(args.onCheckedChange).toHaveBeenCalledWith(true);
    await userEvent.keyboard(' ');
    await expect(box).not.toBeChecked();
  },
};

export const Checked: Story = { args: { defaultChecked: true } };

export const Disabled: Story = { args: { disabled: true } };

export const DisabledChecked: Story = { args: { disabled: true, defaultChecked: true } };

export const Invalid: Story = { args: { 'aria-invalid': true } };

/** The 28px box has a 44px touch target. */
export const TouchTarget: Story = {
  play: async ({ canvas }) => {
    const box = canvas.getByRole('checkbox');
    const before = getComputedStyle(box, '::before');
    const size = box.getBoundingClientRect().width - 2 * parseFloat(before.left);
    await expect(size).toBeGreaterThanOrEqual(44);
  },
};

export const LongUkrainianText: Story = {
  decorators: [phone],
  render: (args) => (
    <div className="flex items-center gap-4" lang="uk">
      <Checkbox id="reserve-uk" {...args} />
      <label
        htmlFor="reserve-uk"
        className="min-w-0 font-display text-xl font-extrabold uppercase italic"
      >
        {longUkrainian.word}
      </label>
    </div>
  ),
};
