import { act, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { aSheetDetail, CAMPAIGN_ID, SHEET_ID } from '../../../test/fixtures';
import { json, problem } from '../../../test/http';
import { renderHookWithClient } from '../../../test/render';
import { stubApi } from '../../../test/stub-api';
import { sheetKeys } from './query-keys';
import { usePowerReserveDialog } from './usePowerReserveDialog';

vi.mock('react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router')>()),
  useParams: () => ({ campaignId: CAMPAIGN_ID, sheetId: SHEET_ID }),
}));

const putPath = `PUT /api/sheets/${SHEET_ID}/power-reserve`;
const at = (powerReserve: number, version = 3) =>
  aSheetDetail({ version, content: { ...aSheetDetail().content, powerReserve } });

/** The pop-up, open on a sheet at level 1. */
async function openAtLevel1(answer: Response | (() => Response) = json(200, at(3, 4))) {
  const api = stubApi({
    [`GET /api/sheets/${SHEET_ID}`]: () => json(200, at(1)),
    [putPath]: answer,
  });
  const rendered = renderHookWithClient(() => usePowerReserveDialog());
  await waitFor(() => {
    expect(rendered.queryClient.getQueryData(sheetKeys.detail(SHEET_ID))).toBeDefined();
  });
  act(() => {
    rendered.result.current.props.onOpenChange(true);
  });
  const puts = () => api.requests.filter((r) => r.method === 'PUT');
  return { ...rendered, puts };
}

type Hook = { current: ReturnType<typeof usePowerReserveDialog> };

function choose(result: Hook, level: number, reason: string) {
  act(() => {
    result.current.props.onLevelChange(level);
    result.current.form.setValue('reason', reason);
  });
}

async function save(result: Hook) {
  await act(async () => {
    result.current.props.onSubmit();
    await Promise.resolve();
  });
}

describe('usePowerReserveDialog', () => {
  it('character-sheets › Save needs a different level', async () => {
    const { result, puts } = await openAtLevel1();
    expect(result.current.props).toMatchObject({ open: true, level: 1, canSave: false });

    await save(result);
    expect(puts()).toEqual([]);

    choose(result, 2, '');
    expect(result.current.props.canSave).toBe(true);
    choose(result, 1, '');
    expect(result.current.props.canSave).toBe(false);
  });

  it('character-sheets › Player marks power reserve during play', async () => {
    const { result, puts, queryClient } = await openAtLevel1();
    choose(result, 3, ' Бій з Чемпіоном ');

    await save(result);

    await waitFor(() => {
      expect(result.current.props.open).toBe(false);
    });
    expect(puts()[0]?.body).toEqual({ level: 3, reason: 'Бій з Чемпіоном' });
    expect(queryClient.getQueryData(sheetKeys.detail(SHEET_ID))).toEqual(at(3, 4));
  });

  it('character-sheets › Choosing a level does not save it', async () => {
    const { result, puts, queryClient } = await openAtLevel1();
    choose(result, 4, 'щось');

    act(() => {
      result.current.props.onOpenChange(false);
    });

    expect(result.current.props.open).toBe(false);
    expect(puts()).toEqual([]);
    expect(queryClient.getQueryData(sheetKeys.detail(SHEET_ID))).toEqual(at(1));
    // The next opening starts from the sheet again.
    act(() => {
      result.current.props.onOpenChange(true);
    });
    expect(result.current.props.level).toBe(1);
    expect(result.current.form.getValues('reason')).toBe('');
  });

  it('character-sheets › Refused change keeps the input', async () => {
    const { result } = await openAtLevel1(problem(422, 'SHEET_ARCHIVED'));
    choose(result, 3, 'Рана');

    await save(result);

    await waitFor(() => {
      expect(result.current.props.formErrorId).toBe('error.SHEET_ARCHIVED');
    });
    expect(result.current.props).toMatchObject({ open: true, level: 3, isSubmitting: false });
    expect(result.current.form.getValues('reason')).toBe('Рана');
  });

  it('puts a server error about the reason on its field', async () => {
    const { result } = await openAtLevel1(
      problem(400, 'VALIDATION_FAILED', {
        errors: [{ path: 'reason', message: 'validation.tooLong' }],
      }),
    );
    choose(result, 3, 'Рана');

    await save(result);

    await waitFor(() => {
      expect(result.current.form.getFieldState('reason').error?.message).toBe('validation.tooLong');
    });
    expect(result.current.props.formErrorId).toBeNull();
  });

  it('a reason that is too long is not sent', async () => {
    const { result, puts } = await openAtLevel1();
    choose(result, 3, 'я'.repeat(301));

    await save(result);

    expect(result.current.form.getFieldState('reason').error?.message).toBe('validation.tooLong');
    expect(puts()).toEqual([]);
  });
});
