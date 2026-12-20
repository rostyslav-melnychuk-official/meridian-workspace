import type { Meta, StoryObj } from '@storybook/react-vite';
import { phone } from '../../.storybook/decorators';
import { Panel } from './panel';
import { Skeleton } from './skeleton';

const meta = {
  title: 'Components/Skeleton',
  component: Skeleton,
  args: { className: 'h-6 w-48' },
} satisfies Meta<typeof Skeleton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Block: Story = {};

export const OnAgedPaper: Story = {
  render: (args) => (
    <Panel tone="paper-aged">
      <Skeleton {...args} tone="paper" />
    </Panel>
  ),
};

/** A loading card keeps the size of the loaded one; the region announces that it is busy. */
export const LoadingCard: Story = {
  decorators: [phone],
  render: () => (
    <Panel as="section" aria-busy="true" aria-label="Loading">
      <div className="flex gap-4">
        <Skeleton className="size-24 shrink-0" />
        <div className="flex flex-1 flex-col gap-3">
          <Skeleton className="h-7 w-3/4" />
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-5 w-2/3" />
        </div>
      </div>
    </Panel>
  ),
};
