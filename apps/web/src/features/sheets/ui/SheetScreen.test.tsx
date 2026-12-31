import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { aSheetDetail, CAMPAIGN_ID } from '../../../test/fixtures';
import { renderUi } from '../../../test/render';
import { toSheetView } from '../lib/sheets';
import { SheetScreen, type SheetScreenProps } from './SheetScreen';

const editable = toSheetView(aSheetDetail());
const archived = toSheetView(aSheetDetail({ status: 'archived', myAccess: 'read' }));

const base: SheetScreenProps = {
  isLoading: false,
  isNotFound: false,
  errorMessageId: null,
  onRetry: vi.fn(),
  campaignHref: `/campaigns/${CAMPAIGN_ID}`,
  sheet: editable,
  powerReserveAction: <button type="button">Change</button>,
  isEditing: false,
  onEdit: vi.fn(),
  edit: {
    onSubmit: vi.fn(),
    onCancel: vi.fn(),
    isSubmitting: false,
    formErrorId: null,
    isConflict: false,
    onReload: vi.fn(),
    isReloading: false,
  },
};

describe('SheetScreen', () => {
  it('shows a placeholder while loading', () => {
    const { container } = renderUi(<SheetScreen {...base} isLoading sheet={null} />);

    expect(screen.getByText('Loading…')).toBeInTheDocument();
    expect(container).toMatchSnapshot();
  });

  it('says so when the sheet is not found, with the way back', () => {
    const { container } = renderUi(<SheetScreen {...base} isNotFound sheet={null} />);

    expect(screen.getByRole('alert')).toHaveTextContent('This sheet doesn’t exist');
    expect(screen.getByRole('link', { name: 'Back to the campaign' })).toHaveAttribute(
      'href',
      `/campaigns/${CAMPAIGN_ID}`,
    );
    expect(container).toMatchSnapshot();
  });

  it('shows an error with a retry', async () => {
    const onRetry = vi.fn();
    renderUi(
      <SheetScreen {...base} sheet={null} errorMessageId="error.NETWORK_ERROR" onRetry={onRetry} />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('No connection');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalled();
  });

  it('character-sheets › Assigned player opens their sheet', async () => {
    const onEdit = vi.fn();
    const { container } = renderUi(<SheetScreen {...base} onEdit={onEdit} />);

    expect(screen.getByRole('heading', { level: 1, name: 'Чемпіон' })).toBeInTheDocument();
    for (const [stat, value] of [
      ['Brawler', '+3'],
      ['Stuntman', '+1'],
      ['Tactician', '−1'],
      ['Symbol', '+2'],
    ] as const) {
      expect(screen.getByRole('figure', { name: stat })).toHaveTextContent(value);
    }
    expect(screen.getByText('Played by')).toHaveTextContent('Played by Чемпіон Сили');
    expect(screen.getByRole('button', { name: 'Change' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Edit sheet' }));
    expect(onEdit).toHaveBeenCalled();
    expect(container).toMatchSnapshot();
  });

  it('character-sheets › Power reserve line is shown', () => {
    renderUi(<SheetScreen {...base} />);

    const reserve = screen.getByRole('region', { name: 'Power reserve' });
    expect(reserve).toHaveTextContent('2');
    expect(reserve).toHaveTextContent('Okay, now it’s serious.');
    expect(reserve).toHaveTextContent('If I have to, I’ll show what I can do.');
    expect(screen.queryByText('Even if it breaks me!')).not.toBeInTheDocument();
  });

  it('character-sheets › Signature moves come first', () => {
    renderUi(<SheetScreen {...base} />);

    const names = screen
      .getAllByRole('region')
      .map(
        (region) =>
          region.getAttribute('aria-label') ?? within(region).getByRole('heading').textContent,
      );
    expect(names).toEqual([
      'Stats',
      'Power reserve',
      'Signature moves',
      'Abilities',
      'Limitations',
      'Allies and enemies',
      'Origin',
    ]);
    const heroName = screen.getByRole('heading', { level: 1 });
    expect(heroName.compareDocumentPosition(screen.getByRole('region', { name: 'Stats' }))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it('character-sheets › Archived sheet is shown read-only', () => {
    const { container } = renderUi(<SheetScreen {...base} sheet={archived} />);

    expect(screen.getByText('Archived')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit sheet' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Change' })).not.toBeInTheDocument();
    expect(container).toMatchSnapshot();
  });

  it('a viewer who may not edit gets no controls on an active sheet', () => {
    renderUi(<SheetScreen {...base} sheet={toSheetView(aSheetDetail({ myAccess: 'read' }))} />);

    expect(screen.queryByRole('button', { name: 'Edit sheet' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Change' })).not.toBeInTheDocument();
  });

  it('character-sheets › Ukrainian sheet content is shown as written', () => {
    renderUi(<SheetScreen {...base} />);

    const realName = screen.getByText('Рен Оказакі');
    expect(realName).toHaveAttribute('lang', 'uk');
    expect(screen.getByRole('heading', { level: 1 })).toHaveAttribute('lang', 'uk');
    expect(screen.getByText('Удар грому')).toHaveAttribute('lang', 'uk');
    expect(screen.getByText('Leap of faith')).toHaveAttribute('lang', 'en');
    const origin = screen.getByText(/Вижив після аварії/);
    expect(origin.textContent).toBe('Вижив після аварії на Меридіані.\nТепер чує, як гуде місто.');
  });

  it('shows empty fields as not filled in, and an unknown real name', () => {
    const blank = aSheetDetail();
    renderUi(
      <SheetScreen
        {...base}
        sheet={toSheetView(
          aSheetDetail({
            assignee: null,
            content: { ...blank.content, realName: '', limitations: '', alliesAndEnemies: [] },
          }),
        )}
      />,
    );

    expect(screen.getByText('Unknown')).toBeInTheDocument();
    expect(screen.getByText('Not handed to a player yet')).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: 'Limitations' })).getByText('Not filled in yet.'),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: 'Allies and enemies' })).getByText(
        'Not filled in yet.',
      ),
    ).toBeInTheDocument();
  });

  it('localization › Screen in Ukrainian', () => {
    renderUi(<SheetScreen {...base} />, { language: 'uk' });

    for (const stat of ['Таран', 'Трюкач', 'Тактик', 'Символ']) {
      expect(screen.getByRole('figure', { name: stat })).toBeInTheDocument();
    }
    for (const heading of ['Походження', 'Здібності', 'Обмеження', 'Коронні прийоми']) {
      expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument();
    }
    expect(screen.getByRole('button', { name: 'Редагувати аркуш' })).toBeInTheDocument();
    expect(screen.getByText('Добре. Тепер я серйозно.')).toBeInTheDocument();
    expect(screen.getByText('Якщо доведеться — покажу, на що я здатен.')).toBeInTheDocument();
  });
});
