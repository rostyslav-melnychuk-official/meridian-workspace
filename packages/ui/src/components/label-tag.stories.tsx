import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent } from 'storybook/test';
import { longUkrainian, onPage, phone } from '../../.storybook/decorators';
import { Input } from './input';
import { LabelTag } from './label-tag';

const meta = {
  title: 'Components/LabelTag',
  component: LabelTag,
  args: { children: 'Hero name:' },
  argTypes: {
    tone: { control: 'inline-radio', options: ['ink', 'red'] },
    tilt: { control: 'inline-radio', options: ['none', 'left', 'right'] },
  },
} satisfies Meta<typeof LabelTag>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Ink: Story = {};

export const Red: Story = { args: { tone: 'red' } };

export const Tilts: Story = {
  render: (args) => (
    <div className="flex flex-wrap gap-4">
      <LabelTag {...args} tilt="left" />
      <LabelTag {...args} tilt="none" />
      <LabelTag {...args} tilt="right" />
    </div>
  ),
};

export const OnThePage: Story = {
  decorators: [onPage],
  args: { tone: 'red', children: 'Heroes association' },
};

/** As the visible label of an input: clicking the tag focuses the field. */
export const AsFieldLabel: Story = {
  render: (args) => (
    <div className="flex max-w-md flex-col items-start gap-2">
      <LabelTag {...args} asChild>
        <label htmlFor="hero-name">Hero name:</label>
      </LabelTag>
      <Input id="hero-name" defaultValue="Sketch" />
    </div>
  ),
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByText('Hero name:'));
    await expect(canvas.getByLabelText('Hero name:')).toHaveFocus();
  },
};

export const LongUkrainianText: Story = {
  decorators: [phone],
  args: { lang: 'uk', children: longUkrainian.title },
};
