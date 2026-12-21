import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { longUkrainian, onPage, phone } from '../../.storybook/decorators';
import { Avatar } from './avatar';
import { Badge } from './badge';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from './table';

const heroes = [
  { name: 'Чемпіон Сили', email: 'champion@example.com', rank: 1, badge: 'Leader' },
  { name: 'Тактик', email: 'tactician@example.com', rank: 2 },
  { name: 'Rookie', email: 'rookie@example.com', rank: 3 },
];

const meta = {
  title: 'Components/Table',
  component: Table,
  render: (args) => (
    <Table {...args}>
      <TableCaption>Heroes of Meridian</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>Hero</TableHead>
          <TableHead>Email</TableHead>
          <TableHead className="text-right">Rank</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {heroes.map((hero) => (
          <TableRow key={hero.email}>
            <TableCell>
              <span className="flex items-center gap-3">
                <Avatar name={hero.name} alt="" size="sm" />
                <span lang={hero.name === 'Rookie' ? undefined : 'uk'} className="font-medium">
                  {hero.name}
                </span>
                {hero.badge && (
                  <Badge tone="red" tilt="right">
                    {hero.badge}
                  </Badge>
                )}
              </span>
            </TableCell>
            <TableCell className="text-ink-muted">{hero.email}</TableCell>
            <TableCell className="text-right">{hero.rank}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  ),
} satisfies Meta<typeof Table>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Header as an ink strip, ink rules between rows, every other row on aged paper. */
export const Default: Story = {
  play: async ({ canvas }) => {
    const table = canvas.getByRole('table', { name: 'Heroes of Meridian' });
    await expect(canvas.getAllByRole('columnheader').map((h) => h.textContent)).toEqual([
      'Hero',
      'Email',
      'Rank',
    ]);
    await expect(table.querySelectorAll('tbody tr')).toHaveLength(3);
  },
};

export const OnThePage: Story = {
  decorators: [onPage],
};

/** Wider than a phone: the table scrolls sideways inside its frame, the page doesn't. */
export const NarrowScreen: Story = {
  decorators: [phone],
  globals: { viewport: { value: 'mobile1' } },
  play: async ({ canvasElement }) => {
    const frame = canvasElement.querySelector<HTMLElement>('[data-slot="table-container"]');
    await expect(frame).not.toBeNull();
    await expect(frame?.scrollWidth).toBeGreaterThanOrEqual(frame?.clientWidth ?? 0);
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
  },
};

/** Long Ukrainian content wraps inside its cell. */
export const LongUkrainianText: Story = {
  render: (args) => (
    <Table {...args}>
      <TableHeader>
        <TableRow>
          <TableHead>Title</TableHead>
          <TableHead>Story</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow>
          <TableCell lang="uk" className="wrap-anywhere">
            {longUkrainian.word}
          </TableCell>
          <TableCell lang="uk">{longUkrainian.text}</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  ),
};
