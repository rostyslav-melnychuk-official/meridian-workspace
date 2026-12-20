import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, screen, userEvent, waitFor } from 'storybook/test';
import { Button } from './button';
import { toast, Toaster } from './toast';

const meta = {
  title: 'Components/Toast',
  component: Toaster,
  args: { label: 'Notifications' },
  parameters: { layout: 'fullscreen' },
  render: (args) => (
    <div className="flex min-h-96 flex-wrap content-start gap-3 p-4">
      <Toaster {...args} />
      <Button
        onClick={() => toast.success('Sheet saved', { description: 'Sketch is up to date.' })}
      >
        Save
      </Button>
      <Button
        variant="paper"
        onClick={() =>
          toast.error('Couldn’t save', { description: 'Check your connection and try again.' })
        }
      >
        Fail
      </Button>
      <Button variant="secondary" onClick={() => toast('Assigned to Ren')}>
        Plain
      </Button>
      <Button
        variant="accent"
        onClick={() =>
          toast('Ability deleted', { action: { label: 'Undo', onClick: () => undefined } })
        }
      >
        With action
      </Button>
    </div>
  ),
} satisfies Meta<typeof Toaster>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Success: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    const toastPart = await screen.findByText('Sheet saved');
    // Toasts slide in from transparent.
    await waitFor(() => expect(toastPart).toBeVisible());
  },
};

export const Error: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Fail' }));
    const toastPart = await screen.findByText('Couldn’t save');
    // Toasts slide in from transparent.
    await waitFor(() => expect(toastPart).toBeVisible());
  },
};

export const WithAction: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'With action' }));
    const toastPart = await screen.findByRole('button', { name: 'Undo' });
    // Toasts slide in from transparent.
    await waitFor(() => expect(toastPart).toBeVisible());
  },
};
