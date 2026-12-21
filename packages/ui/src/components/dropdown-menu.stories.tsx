import type { Meta, StoryObj } from '@storybook/react-vite';
import { LogOutIcon, UserIcon } from 'lucide-react';
import { useState } from 'react';
import { expect, fn, screen, userEvent, waitFor } from 'storybook/test';
import { longUkrainian, onPage, phone } from '../../.storybook/decorators';
import { Avatar } from './avatar';
import { Button } from './button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './dropdown-menu';

const onAccount = fn();
const onSignOut = fn();

const meta = {
  title: 'Components/DropdownMenu',
  component: DropdownMenu,
  args: { onOpenChange: fn() },
  render: (args) => (
    <div className="flex justify-end">
      <DropdownMenu {...args}>
        <DropdownMenuTrigger asChild>
          <Button variant="paper" size="sm">
            <Avatar name="Чемпіон Сили" alt="" size="sm" />
            <span lang="uk">Чемпіон Сили</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuLabel lang="uk">champion@example.com</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem onSelect={onAccount}>
              <UserIcon aria-hidden strokeWidth={3} /> Account
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={onSignOut}>
              <LogOutIcon aria-hidden strokeWidth={3} /> Sign out
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  ),
} satisfies Meta<typeof DropdownMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Opens on tap, closes on Escape and gives focus back to the trigger. */
export const Closed: Story = {
  play: async ({ args, canvas }) => {
    const trigger = canvas.getByRole('button', { name: 'Чемпіон Сили' });
    await expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
    await userEvent.click(trigger);
    const menu = await screen.findByRole('menu');
    await waitFor(() => expect(menu).toBeVisible());
    await expect(args.onOpenChange).toHaveBeenCalledWith(true);
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    await expect(trigger).toHaveFocus();
  },
};

/** Keyboard: Enter opens with the first item focused, arrows move, Enter selects. */
export const Keyboard: Story = {
  play: async ({ canvas }) => {
    onSignOut.mockClear();
    canvas.getByRole('button', { name: 'Чемпіон Сили' }).focus();
    await userEvent.keyboard('{Enter}');
    const account = await screen.findByRole('menuitem', { name: 'Account' });
    await waitFor(() => expect(account).toHaveFocus());
    await userEvent.keyboard('{ArrowDown}');
    await expect(screen.getByRole('menuitem', { name: 'Sign out' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(onSignOut).toHaveBeenCalledOnce();
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
  },
};

/** Open, as a screenshot shows it. Items are at least 44px tall. */
export const Open: Story = {
  args: { defaultOpen: true },
  play: async () => {
    const items = await screen.findAllByRole('menuitem');
    await expect(items.map((item) => item.textContent.trim())).toEqual(['Account', 'Sign out']);
    for (const item of items) {
      await expect(item.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    }
  },
};

export const OnThePage: Story = {
  args: { defaultOpen: true },
  decorators: [onPage],
  play: async () => {
    await expect(await screen.findByRole('menu')).toBeInTheDocument();
  },
};

/** A long Ukrainian name on a phone: the trigger truncates, the menu wraps inside the screen. */
export const LongUkrainianText: Story = {
  args: { defaultOpen: true },
  decorators: [phone],
  globals: { viewport: { value: 'mobile1' } },
  render: (args) => (
    <div className="flex justify-end">
      <DropdownMenu {...args}>
        <DropdownMenuTrigger asChild>
          <Button variant="paper" size="sm" className="max-w-full">
            <Avatar name={longUkrainian.title} alt="" size="sm" />
            <span lang="uk" className="truncate">
              {longUkrainian.title}
            </span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuLabel lang="uk">{longUkrainian.word}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem lang="uk" className="whitespace-normal wrap-anywhere">
            {longUkrainian.word}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  ),
  play: async () => {
    const menu = await screen.findByRole('menu');
    await waitFor(() =>
      expect(menu.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth),
    );
  },
};

const powers = ['Fly over the city', 'Read the change history of any sheet', 'Lift a bus'];

function PowersMenu({ defaultOpen = false }: { defaultOpen?: boolean }) {
  const [ticked, setTicked] = useState<string[]>([powers[1] ?? '']);
  return (
    <div className="flex justify-end">
      <DropdownMenu defaultOpen={defaultOpen}>
        <DropdownMenuTrigger asChild>
          <Button variant="paper" size="sm">
            Powers ({ticked.length})
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuLabel>Powers of Тактик</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {powers.map((power) => (
            <DropdownMenuCheckboxItem
              key={power}
              checked={ticked.includes(power)}
              onSelect={(event) => {
                event.preventDefault();
              }}
              onCheckedChange={(checked) => {
                setTicked((now) => (checked ? [...now, power] : now.filter((p) => p !== power)));
              }}
            >
              {power}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

/** Checkable items, as a screenshot shows them: an inked box with the tick, body-text labels. */
export const CheckboxItems: Story = {
  render: () => <PowersMenu defaultOpen />,
  play: async () => {
    const items = await screen.findAllByRole('menuitemcheckbox');
    await expect(items.map((item) => item.getAttribute('aria-checked'))).toEqual([
      'false',
      'true',
      'false',
    ]);
    for (const item of items) {
      await expect(item.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    }
  },
};

/** Ticking by keyboard: Space toggles, and the menu stays open for the next one. */
export const CheckboxItemsKeyboard: Story = {
  render: () => <PowersMenu />,
  play: async ({ canvas }) => {
    canvas.getByRole('button', { name: 'Powers (1)' }).focus();
    await userEvent.keyboard('{Enter}');
    const fly = await screen.findByRole('menuitemcheckbox', { name: 'Fly over the city' });
    await waitFor(() => expect(fly).toHaveFocus());
    await userEvent.keyboard(' ');
    await expect(fly).toHaveAttribute('aria-checked', 'true');
    await userEvent.keyboard('{ArrowDown}{ArrowDown} ');
    await expect(screen.getByRole('menuitemcheckbox', { name: 'Lift a bus' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await expect(screen.getByRole('menu')).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Powers (3)' })).toBeInTheDocument();
  },
};
