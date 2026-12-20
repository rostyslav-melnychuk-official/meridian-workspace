import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { onPage } from '../../.storybook/decorators';
import { Doodle, doodleShapes } from './doodle';

const meta = {
  title: 'Components/Doodle',
  component: Doodle,
  args: { shape: 'star', className: 'size-16 text-ink' },
  argTypes: { shape: { control: 'select', options: doodleShapes } },
} satisfies Meta<typeof Doodle>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Single: Story = {
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  },
};

export const AllShapes: Story = {
  render: (args) => (
    <div className="flex flex-wrap gap-6">
      {doodleShapes.map((shape) => (
        <Doodle key={shape} {...args} shape={shape} />
      ))}
    </div>
  ),
};

export const Colours: Story = {
  decorators: [onPage],
  render: () => (
    <div className="flex flex-wrap gap-6">
      <Doodle shape="star" className="size-12 text-paper" />
      <Doodle shape="bolt" className="size-12 text-hero-yellow" />
      <Doodle shape="crown" className="size-12 text-hero-red" />
      <Doodle shape="tape" className="size-16 -rotate-6 text-hero-blue" />
      <Doodle shape="safety-pin" className="size-14 text-paper" />
      <Doodle shape="scribble-x" className="size-12 text-hero-red" />
    </div>
  ),
};
