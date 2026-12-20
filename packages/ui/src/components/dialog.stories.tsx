import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, screen, userEvent, waitFor } from 'storybook/test';
import { longUkrainian } from '../../.storybook/decorators';
import { Button } from './button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './dialog';

const meta = {
  title: 'Components/Dialog',
  component: Dialog,
  args: { onOpenChange: fn() },
  render: (args) => (
    <Dialog {...args}>
      <DialogTrigger asChild>
        <Button variant="paper">Delete ability</Button>
      </DialogTrigger>
      <DialogContent closeLabel="Close">
        <DialogHeader>
          <DialogTitle>Delete ability?</DialogTitle>
          <DialogDescription>“Drawn into being” will be removed from the sheet.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button>Delete</Button>
          </DialogClose>
          <DialogClose asChild>
            <Button variant="paper">Keep it</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
} satisfies Meta<typeof Dialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Closed: Story = {
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Delete ability' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete ability?' });
    // Visible once the stamp-in animation has started.
    await waitFor(() => expect(dialog).toBeVisible());
    await expect(args.onOpenChange).toHaveBeenCalledWith(true);
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await expect(canvas.getByRole('button', { name: 'Delete ability' })).toHaveFocus();
  },
};

export const Open: Story = {
  args: { defaultOpen: true },
  play: async () => {
    const dialog = await screen.findByRole('dialog', { name: 'Delete ability?' });
    await expect(dialog).toHaveAccessibleDescription(
      '“Drawn into being” will be removed from the sheet.',
    );
    await expect(screen.getByRole('button', { name: 'Delete' })).toHaveFocus();
  },
};

export const CloseButton: Story = {
  args: { defaultOpen: true },
  play: async ({ args }) => {
    await userEvent.click(await screen.findByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await expect(args.onOpenChange).toHaveBeenCalledWith(false);
  },
};

export const LongUkrainianText: Story = {
  args: { defaultOpen: true },
  globals: { viewport: { value: 'mobile1' } },
  render: (args) => (
    <Dialog {...args}>
      <DialogContent closeLabel="Close" lang="uk">
        <DialogHeader>
          <DialogTitle>{longUkrainian.word}</DialogTitle>
          <DialogDescription>{longUkrainian.title}</DialogDescription>
        </DialogHeader>
        <p>{longUkrainian.text}</p>
        <DialogFooter>
          <DialogClose asChild>
            <Button>Гаразд</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
};
