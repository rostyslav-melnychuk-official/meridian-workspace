import { status } from '@grpc/grpc-js';
import { describe, expect, it } from 'vitest';
import { DomainError, type DomainErrorKind } from '../errors/domain-error.js';
import { ERROR_CODE_METADATA_KEY, toGrpcError } from './grpc-exception.filter.js';

describe('toGrpcError', () => {
  it.each<[DomainErrorKind, status]>([
    ['invalid', status.INVALID_ARGUMENT],
    ['unauthenticated', status.UNAUTHENTICATED],
    ['forbidden', status.PERMISSION_DENIED],
    ['not_found', status.NOT_FOUND],
    ['conflict', status.ALREADY_EXISTS],
    ['stale', status.ABORTED],
    ['precondition', status.FAILED_PRECONDITION],
  ])('maps a %s DomainError to status %i with its code in metadata', (kind, expected) => {
    const reply = toGrpcError(new DomainError(kind, 'SOME_CODE', 'what went wrong'));

    expect(reply.code).toBe(expected);
    expect(reply.details).toBe('what went wrong');
    expect(reply.metadata.get(ERROR_CODE_METADATA_KEY)).toEqual(['SOME_CODE']);
  });

  it('maps any other error to INTERNAL without its message', () => {
    const reply = toGrpcError(new Error('password=hunter2 leaked in a stack'));

    expect(reply.code).toBe(status.INTERNAL);
    expect(reply.details).toBe('internal error');
    expect(reply.metadata.get(ERROR_CODE_METADATA_KEY)).toEqual(['INTERNAL']);
  });
});
