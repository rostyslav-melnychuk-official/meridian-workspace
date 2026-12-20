import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent } from 'storybook/test';
import { longUkrainian, phone } from '../../.storybook/decorators';
import { Input } from './input';
import { LabelTag } from './label-tag';

const meta = {
  title: 'Components/Input',
  component: Input,
  args: { 'aria-label': 'Hero name', placeholder: 'Who are you?' },
  decorators: [
    (Story) => (
      <div className="max-w-md">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Input>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {
  play: async ({ canvas }) => {
    const input = canvas.getByRole('textbox', { name: 'Hero name' });
    await userEvent.type(input, 'Sketch');
    await expect(input).toHaveValue('Sketch');
  },
};

export const Filled: Story = { args: { defaultValue: 'Sketch' } };

export const Invalid: Story = {
  render: (args) => (
    <div className="flex flex-col items-start gap-2">
      <LabelTag asChild>
        <label htmlFor="hero-name">Hero name:</label>
      </LabelTag>
      <Input
        {...args}
        aria-label={undefined}
        id="hero-name"
        aria-invalid
        aria-describedby="hero-name-error"
      />
      <p id="hero-name-error" role="alert" className="text-hero-red-ink">
        Give your hero a name.
      </p>
    </div>
  ),
};

export const Disabled: Story = { args: { defaultValue: 'Sketch', disabled: true } };

export const ReadOnly: Story = { args: { defaultValue: 'Ren Okazaki', readOnly: true } };

export const LongUkrainianText: Story = {
  decorators: [phone],
  args: { defaultValue: longUkrainian.title, lang: 'uk' },
};

export const Phone: Story = { decorators: [phone], args: { defaultValue: 'Sketch' } };
