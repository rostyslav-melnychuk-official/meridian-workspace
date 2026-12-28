import { act, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { aSheetDetail, CAMPAIGN_ID, SHEET_ID } from '../../../test/fixtures';
import { json, problem } from '../../../test/http';
import { renderHookWithClient } from '../../../test/render';
import { stubApi } from '../../../test/stub-api';
import { useSheetScreen } from './useSheetScreen';

vi.mock('react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router')>()),
  useParams: () => ({ campaignId: CAMPAIGN_ID, sheetId: SHEET_ID }),
}));

const sheetPath = `/api/sheets/${SHEET_ID}`;
const listPath = `/api/campaigns/${CAMPAIGN_ID}/sheets`;
type Result = { current: ReturnType<typeof useSheetScreen> };

async function renderLoaded(answers: Record<string, Response | (() => Response)>) {
  const api = stubApi({ [`GET ${listPath}`]: () => json(200, { sheets: [] }), ...answers });
  const rendered = renderHookWithClient(() => useSheetScreen());
  await waitFor(() => {
    expect(rendered.result.current.props.isLoading).toBe(false);
  });
  return { ...rendered, ...api };
}

async function save(result: Result) {
  await act(async () => {
    result.current.props.edit.onSubmit();
    await Promise.resolve();
  });
}

describe('useSheetScreen', () => {
  it('shows the sheet with the controls its access allows', async () => {
    const { result } = await renderLoaded({ [`GET ${sheetPath}`]: json(200, aSheetDetail()) });

    expect(result.current.props.sheet?.heroName.text).toBe('Чемпіон');
    expect(result.current.props.sheet?.canEdit).toBe(true);
    expect(result.current.props.campaignHref).toBe(`/campaigns/${CAMPAIGN_ID}`);
  });

  it('an archived sheet can’t be edited, so there is no form', async () => {
    const { result } = await renderLoaded({
      [`GET ${sheetPath}`]: json(200, aSheetDetail({ status: 'archived', myAccess: 'read' })),
    });

    act(() => {
      result.current.props.onEdit();
    });

    expect(result.current.props.sheet?.canEdit).toBe(false);
    expect(result.current.props.isEditing).toBe(false);
  });

  it('SHEET_NOT_FOUND is the not-found state, not an error', async () => {
    const { result } = await renderLoaded({
      [`GET ${sheetPath}`]: problem(404, 'SHEET_NOT_FOUND'),
    });

    expect(result.current.props.isNotFound).toBe(true);
    expect(result.current.props.errorMessageId).toBeNull();
  });

  it('a valid save sends the content with the version and returns to the read view', async () => {
    const saved = aSheetDetail({
      version: 4,
      content: { ...aSheetDetail().content, realName: 'Рен' },
    });
    const { result, requests } = await renderLoaded({
      [`GET ${sheetPath}`]: json(200, aSheetDetail()),
      [`PUT ${sheetPath}`]: json(200, saved),
    });

    act(() => {
      result.current.props.onEdit();
    });
    expect(result.current.props.isEditing).toBe(true);
    expect(result.current.form.getValues('realName')).toBe('Рен Оказакі');
    act(() => {
      result.current.form.setValue('realName', 'Рен');
    });
    await save(result);

    await waitFor(() => {
      expect(result.current.props.isEditing).toBe(false);
    });
    expect(requests.find((r) => r.method === 'PUT')?.body).toMatchObject({
      version: 3,
      content: {
        heroName: 'Чемпіон',
        realName: 'Рен',
        signatureMoves: ['Удар грому', 'Leap of faith'],
      },
    });
    expect(result.current.props.sheet?.realName?.text).toBe('Рен');
  });

  it('character-sheets › Version conflict on save (form error, input kept until reload)', async () => {
    let serverSheet = aSheetDetail();
    const { result, requests } = await renderLoaded({
      [`GET ${sheetPath}`]: () => json(200, serverSheet),
      [`PUT ${sheetPath}`]: () => problem(409, 'SHEET_VERSION_CONFLICT'),
    });
    act(() => {
      result.current.props.onEdit();
    });
    act(() => {
      result.current.form.setValue('realName', 'Моє');
    });
    serverSheet = aSheetDetail({ version: 5, content: { ...serverSheet.content, brawler: 6 } });

    await save(result);

    await waitFor(() => {
      expect(result.current.props.edit.formErrorId).toBe('error.SHEET_VERSION_CONFLICT');
    });
    expect(result.current.props.edit.isConflict).toBe(true);
    expect(result.current.props.isEditing).toBe(true);
    expect(result.current.form.getValues('realName')).toBe('Моє');

    act(() => {
      result.current.props.edit.onReload();
    });

    await waitFor(() => {
      expect(result.current.form.getValues('brawler')).toBe(6);
    });
    expect(result.current.form.getValues('realName')).toBe('Рен Оказакі');
    expect(result.current.props.edit.formErrorId).toBeNull();
    expect(requests.filter((r) => r.method === 'PUT')).toHaveLength(1);
    act(() => {
      result.current.props.edit.onSubmit();
    });
    await waitFor(() => {
      expect(requests.filter((r) => r.method === 'PUT').at(-1)?.body).toMatchObject({ version: 5 });
    });
  });

  it('server field errors land on their fields (content.signatureMoves.1)', async () => {
    const { result } = await renderLoaded({
      [`GET ${sheetPath}`]: json(200, aSheetDetail()),
      [`PUT ${sheetPath}`]: problem(400, 'VALIDATION_FAILED', {
        errors: [{ path: 'content.signatureMoves.1', message: 'validation.tooLong' }],
      }),
    });
    act(() => {
      result.current.props.onEdit();
    });

    await save(result);

    await waitFor(() => {
      expect(result.current.form.getFieldState('signatureMoves.1').error?.message).toBe(
        'validation.tooLong',
      );
    });
    expect(result.current.props.edit.formErrorId).toBeNull();
  });
});
