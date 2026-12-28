import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent } from 'storybook/test';
import { longUkrainian, phone } from '../../.storybook/decorators';
import { Textarea } from './textarea';

const meta = {
  title: 'Components/Textarea',
  component: Textarea,
  args: { 'aria-label': 'Abilities', placeholder: 'What can your hero do?' },
  argTypes: { variant: { control: 'inline-radio', options: ['lined', 'plain'] } },
  decorators: [
    (Story) => (
      <div className="max-w-md">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Textarea>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Lined: Story = {
  play: async ({ canvas }) => {
    const textarea = canvas.getByRole('textbox', { name: 'Abilities' });
    await userEvent.type(textarea, 'Draws things{Enter}that become real');
    await expect(textarea).toHaveValue('Draws things\nthat become real');
  },
};

export const LinedFilled: Story = {
  args: {
    defaultValue:
      'Ink body: the body produces ink.\nDrawn into being: materialises a drawn object.',
  },
};

/** Starts at two lines, for a short note. */
export const Small: Story = { args: { size: 'sm', rows: 2 } };

export const Plain: Story = { args: { variant: 'plain' } };

export const Invalid: Story = { args: { 'aria-invalid': true, defaultValue: 'Too long…' } };

export const Disabled: Story = { args: { disabled: true, defaultValue: 'Locked by the GM' } };

export const LongUkrainianText: Story = {
  decorators: [phone],
  args: { lang: 'uk', defaultValue: `${longUkrainian.word} ${longUkrainian.text}` },
};
