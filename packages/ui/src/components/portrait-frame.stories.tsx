import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { onPage } from '../../.storybook/decorators';
import { PortraitFrame } from './portrait-frame';

const picture =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 80 80'%3E%3Crect width='80' height='80' fill='%232d62a2'/%3E%3Ccircle cx='40' cy='30' r='16' fill='%23f3e5d8'/%3E%3Cpath d='M10 80 C10 52 70 52 70 80Z' fill='%23cb3b30'/%3E%3C/svg%3E";

const meta = {
  title: 'Components/PortraitFrame',
  component: PortraitFrame,
  argTypes: { children: { control: false } },
  render: (args) => (
    <div className="w-56 p-6">
      <PortraitFrame {...args} />
    </div>
  ),
} satisfies Meta<typeof PortraitFrame>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Keeps the portrait's place; screen readers skip it. */
export const Empty: Story = {
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-slot="portrait-frame"]')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
  },
};

export const WithImage: Story = {
  args: { children: <img src={picture} alt="Чемпіон" /> },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('img', { name: 'Чемпіон' })).toBeVisible();
  },
};

/** The small frame beside the names on a phone. */
export const Small: Story = {
  render: (args) => (
    <div className="w-32 p-4">
      <PortraitFrame {...args} />
    </div>
  ),
};

export const OnThePage: Story = { decorators: [onPage] };
