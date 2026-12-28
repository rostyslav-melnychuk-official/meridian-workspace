import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { longUkrainian, onPage, phone } from '../../.storybook/decorators';
import { LabelTag } from './label-tag';
import { Panel } from './panel';

const meta = {
  title: 'Components/Panel',
  component: Panel,
  args: {
    children: (
      <>
        <LabelTag className="mb-3">Origin</LabelTag>
        <p>Grew up above a print shop; learned to draw before learning to read.</p>
      </>
    ),
  },
  argTypes: {
    tone: { control: 'inline-radio', options: ['paper', 'paper-aged', 'photo'] },
    edge: { control: 'inline-radio', options: ['clean', 'torn'] },
    accent: { control: 'inline-radio', options: ['none', 'red'] },
  },
  decorators: [onPage],
} satisfies Meta<typeof Panel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Paper: Story = {};

export const PaperAged: Story = { args: { tone: 'paper-aged' } };

export const Photo: Story = { args: { tone: 'photo' } };

export const Torn: Story = { args: { edge: 'torn' } };

export const TornAged: Story = { args: { edge: 'torn', tone: 'paper-aged' } };

/** The frame of the block that matters most, with a list as long as players write them. */
export const AccentRed: Story = {
  decorators: [phone],
  args: {
    accent: 'red',
    tone: 'paper-aged',
    children: (
      <ul lang="uk" className="list-disc space-y-1 pl-5 marker:text-hero-red">
        {[longUkrainian.word, longUkrainian.title, longUkrainian.text, 'Удар грому'].map((move) => (
          <li key={move}>{move}</li>
        ))}
      </ul>
    ),
  },
};

export const AsSection: Story = {
  args: { as: 'section', 'aria-label': 'Origin' },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole('region', { name: 'Origin' })).toBe(
      canvasElement.querySelector('section'),
    );
  },
};

export const LongUkrainianText: Story = {
  decorators: [phone],
  args: {
    edge: 'torn',
    tone: 'paper-aged',
    children: (
      <div lang="uk">
        <LabelTag className="mb-3">Походження</LabelTag>
        <p className="mb-2 font-display text-2xl font-extrabold uppercase italic">
          {longUkrainian.word}
        </p>
        <p>{longUkrainian.text}</p>
      </div>
    ),
  },
};
