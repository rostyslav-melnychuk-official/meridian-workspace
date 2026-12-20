import type { Meta, StoryObj } from '@storybook/react-vite';
import { phone } from '../../.storybook/decorators';
import { NumberMarker } from './number-marker';

const meta = {
  title: 'Components/NumberMarker',
  component: NumberMarker,
  args: { children: 1 },
  argTypes: {
    tone: { control: 'inline-radio', options: ['red', 'blue', 'yellow'] },
    size: { control: 'inline-radio', options: ['md', 'lg'] },
  },
} satisfies Meta<typeof NumberMarker>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Red: Story = {};

export const Blue: Story = { args: { tone: 'blue', children: 2 } };

export const Yellow: Story = { args: { tone: 'yellow', children: 3 } };

export const Large: Story = { args: { size: 'lg', children: 4 } };

/** The reserve track from the paper sheet: a marker, a title and a handwritten flavour line. */
export const Track: Story = {
  decorators: [phone],
  render: () => (
    <ol className="flex flex-col gap-4">
      {(
        [
          ['red', 'Just getting started!', 'A real hero doesn’t fall after the first hit.'],
          ['blue', 'Fine. Now it’s serious.', 'If I have to, I’ll show what I can do.'],
          ['yellow', 'Even if it breaks me!', 'The cost doesn’t matter while people are safe.'],
          ['red', 'For everyone I protect!', 'I have no right to lose.'],
        ] as const
      ).map(([tone, title, line], index) => (
        <li key={title} className="flex items-center gap-3 bg-paper p-3">
          <NumberMarker tone={tone}>{index + 1}</NumberMarker>
          <div>
            <p className="font-display text-xl leading-tight font-extrabold uppercase italic">
              {title}
            </p>
            <p className="font-hand text-lg leading-tight">{line}</p>
          </div>
        </li>
      ))}
    </ol>
  ),
};
