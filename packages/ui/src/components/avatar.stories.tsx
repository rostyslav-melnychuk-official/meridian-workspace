import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor } from 'storybook/test';
import { onPage, phone } from '../../.storybook/decorators';
import { Avatar, initialsOf } from './avatar';

/** A small inline portrait (no network in tests): a blue face on mustard. */
const portrait =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 96 96'%3E%3Crect width='96' height='96' fill='%23cf9f37'/%3E%3Ccircle cx='48' cy='38' r='20' fill='%232d62a2'/%3E%3Cpath d='M12 96c4-22 18-32 36-32s32 10 36 32z' fill='%232d62a2'/%3E%3C/svg%3E";

const meta = {
  title: 'Components/Avatar',
  component: Avatar,
  args: { name: 'Чемпіон Сили', lang: 'uk' },
  argTypes: {
    size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] },
    tilt: { control: 'inline-radio', options: ['none', 'left', 'right'] },
  },
} satisfies Meta<typeof Avatar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Without a picture: the initials, from a Cyrillic name. */
export const Initials: Story = {
  play: async ({ canvas }) => {
    const avatar = canvas.getByRole('img', { name: 'Чемпіон Сили' });
    await expect(avatar).toHaveTextContent('ЧС');
    await expect(initialsOf('Їжак')).toBe('Ї');
    await expect(initialsOf('  ada   lovelace  ')).toBe('AL');
    await expect(initialsOf('Анна Марія Ґудзь')).toBe('АҐ');
    await expect(initialsOf('')).toBe('?');
  },
};

export const WithPicture: Story = {
  args: { src: portrait, name: 'Ada Lovelace', lang: undefined },
  play: async ({ canvasElement, canvas }) => {
    await expect(canvas.getByRole('img', { name: 'Ada Lovelace' })).toBeInTheDocument();
    await waitFor(() =>
      expect(canvasElement.querySelector('[data-slot="avatar-image"]')).toBeVisible(),
    );
    await expect(canvasElement.querySelector('[data-slot="avatar-fallback"]')).toBeNull();
  },
};

/** A picture that fails to load falls back to the initials. */
export const BrokenPicture: Story = {
  args: { src: 'data:image/png;base64,broken', name: 'Ада Лавлейс' },
  play: async ({ canvas }) => {
    await waitFor(() => expect(canvas.getByRole('img')).toHaveTextContent('АЛ'));
  },
};

export const Sizes: Story = {
  render: (args) => (
    <div className="flex items-end gap-4">
      <Avatar {...args} size="sm" />
      <Avatar {...args} size="md" />
      <Avatar {...args} size="lg" tilt="left" />
      <Avatar
        {...args}
        size="lg"
        src={portrait}
        name="Ada Lovelace"
        lang={undefined}
        tilt="right"
      />
    </div>
  ),
};

/** Next to a visible name the avatar is decorative: no second announcement of the name. */
export const Decorative: Story = {
  decorators: [phone],
  render: (args) => (
    <div className="flex items-center gap-3">
      <Avatar {...args} alt="" size="sm" />
      <span lang="uk" className="font-display text-xl font-extrabold uppercase italic">
        {args.name}
      </span>
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('img')).toBeNull();
    await expect(canvas.getByText('Чемпіон Сили')).toBeVisible();
  },
};

export const OnThePage: Story = {
  decorators: [onPage],
  args: { size: 'lg', tilt: 'left' },
};
