import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent } from 'storybook/test';
import { phone } from '../../.storybook/decorators';
import { formatSigned } from './stat-tile';
import { Stepper, type StepperProps } from './stepper';

/** Keeps the value in state, so the story behaves like a real field. */
function Controlled(args: StepperProps) {
  const [value, setValue] = useState(args.value);
  return (
    <Stepper
      {...args}
      value={value}
      onChange={(next) => {
        setValue(next);
        args.onChange(next);
      }}
    />
  );
}

const meta = {
  title: 'Components/Stepper',
  component: Stepper,
  args: {
    value: 0,
    min: -6,
    max: 6,
    onChange: fn(),
    'aria-label': 'Brawler',
    decrementLabel: 'Decrease',
    incrementLabel: 'Increase',
    formatValue: formatSigned,
  },
  render: (args) => <Controlled {...args} />,
} satisfies Meta<typeof Stepper>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas }) => {
    const value = canvas.getByRole('spinbutton', { name: 'Brawler' });
    await userEvent.click(canvas.getByRole('button', { name: 'Increase' }));
    await expect(value).toHaveAttribute('aria-valuenow', '1');
    await expect(value).toHaveTextContent('+1');
    await userEvent.click(canvas.getByRole('button', { name: 'Decrease' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Decrease' }));
    await expect(value).toHaveAttribute('aria-valuetext', '−1');
    await expect(args.onChange).toHaveBeenLastCalledWith(-1);
  },
};

export const Keyboard: Story = {
  play: async ({ canvas }) => {
    const value = canvas.getByRole('spinbutton');
    value.focus();
    await userEvent.keyboard('{ArrowUp}{ArrowUp}');
    await expect(value).toHaveAttribute('aria-valuenow', '2');
    await userEvent.keyboard('{End}');
    await expect(value).toHaveAttribute('aria-valuenow', '6');
    await userEvent.keyboard('{ArrowUp}');
    await expect(value).toHaveAttribute('aria-valuenow', '6');
    await userEvent.keyboard('{Home}');
    await expect(value).toHaveAttribute('aria-valuenow', '-6');
    // Back to the default, so the screenshot shows 0.
    await userEvent.keyboard('{PageUp}{PageUp}{PageUp}');
    await expect(value).toHaveAttribute('aria-valuenow', '0');
  },
};

export const AtMinimum: Story = {
  args: { value: -6 },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Decrease' })).toBeDisabled();
    await expect(canvas.getByRole('button', { name: 'Increase' })).toBeEnabled();
  },
};

export const AtMaximum: Story = {
  args: { value: 6 },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Increase' })).toBeDisabled();
  },
};

export const Disabled: Story = {
  args: { disabled: true, value: 2 },
  play: async ({ args, canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Increase' })).toBeDisabled();
    await expect(args.onChange).not.toHaveBeenCalled();
  },
};

export const Invalid: Story = { args: { 'aria-invalid': true } };

/** Buttons keep their 44px touch targets on a phone. */
export const OnPhone: Story = {
  decorators: [phone],
  play: async ({ canvas }) => {
    for (const button of canvas.getAllByRole('button')) {
      await expect(button.getBoundingClientRect().width).toBeGreaterThanOrEqual(44);
      await expect(button.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    }
  },
};
