import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/api-error';
import { applyServerErrors, formLevelErrorId } from './server-errors';

interface Values {
  name: string;
  origin: string;
}

const validation = new ApiError(400, 'VALIDATION_FAILED', {
  fieldErrors: [
    { path: 'name', message: 'validation.required' },
    { path: 'origin', message: 'not a message id' },
  ],
});
const nameTaken = new ApiError(409, 'SHEET_NAME_TAKEN');
const fieldCodes = { SHEET_NAME_TAKEN: 'name' } as const;

describe('applyServerErrors', () => {
  it('puts VALIDATION_FAILED field problems on their fields', () => {
    const form = { setError: vi.fn() };

    expect(applyServerErrors<Values>(form, validation)).toBe(true);
    expect(form.setError).toHaveBeenCalledWith('name', {
      type: 'server',
      message: 'validation.required',
    });
    expect(form.setError).toHaveBeenCalledWith('origin', {
      type: 'server',
      message: 'error.VALIDATION_FAILED',
    });
  });

  it('puts a field-specific code on its field', () => {
    const form = { setError: vi.fn() };

    expect(applyServerErrors<Values>(form, nameTaken, fieldCodes)).toBe(true);
    expect(form.setError).toHaveBeenCalledWith('name', {
      type: 'server',
      message: 'error.SHEET_NAME_TAKEN',
    });
  });

  it('leaves other errors to the form', () => {
    const form = { setError: vi.fn() };

    expect(applyServerErrors<Values>(form, new ApiError(503, 'SERVICE_UNAVAILABLE'))).toBe(false);
    expect(form.setError).not.toHaveBeenCalled();
  });
});

describe('formLevelErrorId', () => {
  it('is null when the error went onto fields, else the error message', () => {
    expect(formLevelErrorId(null)).toBeNull();
    expect(formLevelErrorId(validation)).toBeNull();
    expect(formLevelErrorId<Values>(nameTaken, fieldCodes)).toBeNull();
    expect(formLevelErrorId(new ApiError(503, 'SERVICE_UNAVAILABLE'))).toBe(
      'error.SERVICE_UNAVAILABLE',
    );
  });
});
