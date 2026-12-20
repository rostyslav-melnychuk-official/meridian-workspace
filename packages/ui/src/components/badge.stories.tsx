import type { Meta, StoryObj } from '@storybook/react-vite';
import { ArrowUpIcon } from 'lucide-react';
import { longUkrainian, phone } from '../../.storybook/decorators';
import { Badge } from './badge';

const meta = {
  title: 'Components/Badge',
  component: Badge,
  args: { children: 'GM' },
  argTypes: {
    tone: { control: 'inline-radio', options: ['red', 'blue', 'yellow', 'ink', 'paper'] },
    tilt: { control: 'inline-radio', options: ['none', 'left', 'right'] },
  },
} satisfies Meta<typeof Badge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Tones: Story = {
  render: (args) => (
    <div className="flex flex-wrap gap-3">
      {(['red', 'blue', 'yellow', 'ink', 'paper'] as const).map((tone) => (
        <Badge key={tone} {...args} tone={tone}>
          {tone}
        </Badge>
      ))}
    </div>
  ),
};

export const Tilted: Story = { args: { tone: 'yellow', tilt: 'left', children: 'New' } };

/** Colour is never the only signal: the arrow and the text say it too. */
export const WithIcon: Story = {
  args: {
    tone: 'blue',
    children: (
      <>
        <ArrowUpIcon aria-hidden strokeWidth={3} /> Up 2
      </>
    ),
  },
};

export const LongUkrainianText: Story = {
  decorators: [phone],
  args: { lang: 'uk', tone: 'red', className: 'whitespace-normal', children: longUkrainian.word },
};
