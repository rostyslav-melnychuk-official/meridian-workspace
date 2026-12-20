import { describe, expect, it } from 'vitest';
import { ApiError } from '../api/api-error';
import { toCorrelationId, toErrorMessageId } from './error-message';

describe('toErrorMessageId', () => {
  it('is null without an error', () => {
    expect(toErrorMessageId(null)).toBeNull();
  });

  it('maps a known code to error.<CODE>', () => {
    expect(toErrorMessageId(new ApiError(503, 'SERVICE_UNAVAILABLE'))).toBe(
      'error.SERVICE_UNAVAILABLE',
    );
  });

  it('falls back to error.INTERNAL for unknown codes and other errors', () => {
    expect(toErrorMessageId(new ApiError(422, 'SOMETHING_NEW'))).toBe('error.INTERNAL');
    expect(toErrorMessageId(new Error('boom'))).toBe('error.INTERNAL');
  });
});

describe('toCorrelationId', () => {
  it('returns the id of an ApiError, else null', () => {
    expect(toCorrelationId(new ApiError(500, 'INTERNAL', { correlationId: 'abc' }))).toBe('abc');
    expect(toCorrelationId(new Error('boom'))).toBeNull();
  });
});
