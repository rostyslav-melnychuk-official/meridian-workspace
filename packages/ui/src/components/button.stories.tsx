import type { Meta, StoryObj } from '@storybook/react-vite';
import { PlusIcon, Trash2Icon } from 'lucide-react';
import { expect, fn, userEvent } from 'storybook/test';
import { longUkrainian, onPage, phone } from '../../.storybook/decorators';
import { Button, IconButton } from './button';

const meta = {
  title: 'Components/Button',
  component: Button,
  args: { children: 'Save sheet', onClick: fn() },
  argTypes: {
    variant: {
      control: 'inline-radio',
      options: ['primary', 'secondary', 'accent', 'paper', 'ghost'],
    },
    size: { control: 'inline-radio', options: ['sm', 'md', 'lg', 'icon'] },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Primary: Story = {
  play: async ({ args, canvas }) => {
    const button = canvas.getByRole('button', { name: 'Save sheet' });
    await userEvent.click(button);
    await expect(args.onClick).toHaveBeenCalledOnce();
    button.focus();
    await userEvent.keyboard('{Enter}');
    await expect(args.onClick).toHaveBeenCalledTimes(2);
  },
};

export const Secondary: Story = { args: { variant: 'secondary', children: 'Assign' } };

export const Accent: Story = { args: { variant: 'accent', children: 'Spend reserve' } };

export const Paper: Story = { args: { variant: 'paper', children: 'Cancel' } };

export const Ghost: Story = { args: { variant: 'ghost', children: 'Skip' } };

export const OnThePage: Story = {
  decorators: [onPage],
  render: (args) => (
    <div className="flex flex-wrap gap-4">
      <Button {...args} />
      <Button {...args} variant="paper">
        Cancel
      </Button>
    </div>
  ),
};

export const Sizes: Story = {
  render: (args) => (
    <div className="flex flex-wrap items-center gap-4">
      <Button {...args} size="sm">
        Small
      </Button>
      <Button {...args} size="md">
        Medium
      </Button>
      <Button {...args} size="lg">
        Large
      </Button>
    </div>
  ),
};

export const WithIcon: Story = {
  args: {
    children: (
      <>
        <PlusIcon aria-hidden strokeWidth={3} /> New hero
      </>
    ),
  },
};

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole('button'), { pointerEventsCheck: 0 });
    await expect(args.onClick).not.toHaveBeenCalled();
  },
};

export const Loading: Story = {
  args: { loading: true, children: 'Saving' },
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: 'Saving' });
    await expect(button).toHaveAttribute('aria-busy', 'true');
    await expect(button).toBeDisabled();
  },
};

export const AsLink: Story = {
  args: { asChild: true, children: <a href="#sheet">Open sheet</a> },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('link', { name: 'Open sheet' })).toHaveAttribute(
      'data-slot',
      'button',
    );
  },
};

export const IconOnly: Story = {
  render: () => (
    <div className="flex gap-4">
      <IconButton label="Add ability" icon={<PlusIcon strokeWidth={3} />} />
      <IconButton label="Delete ability" icon={<Trash2Icon />} variant="paper" />
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Add ability' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Delete ability' })).toBeVisible();
  },
};

export const LongUkrainianText: Story = {
  decorators: [phone],
  args: { children: longUkrainian.word, className: 'w-full whitespace-normal', lang: 'uk' },
};

export const Phone: Story = {
  decorators: [phone],
  render: (args) => (
    <div className="flex flex-col gap-3">
      <Button {...args} className="w-full" />
      <Button {...args} variant="paper" className="w-full">
        Cancel
      </Button>
    </div>
  ),
};
