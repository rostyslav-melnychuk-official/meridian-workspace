import { Metadata, status, type ServiceError } from '@grpc/grpc-js';
import { InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { ZodValidationException } from 'nestjs-zod';
import { firstValueFrom, NEVER, timeout } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { ProblemException, toProblem } from './problem-details.js';

function grpcError(code: status, details: string, errorCode?: string): ServiceError {
  const metadata = new Metadata();
  if (errorCode) metadata.set('meridian-error-code', errorCode);
  return Object.assign(new Error(`${code} ${details}`), { code, details, metadata });
}

describe('toProblem', () => {
  it.each([
    [status.INVALID_ARGUMENT, 400],
    [status.UNAUTHENTICATED, 401],
    [status.PERMISSION_DENIED, 403],
    [status.NOT_FOUND, 404],
    [status.ALREADY_EXISTS, 409],
    [status.ABORTED, 409],
    [status.FAILED_PRECONDITION, 422],
  ])('maps gRPC status %i to HTTP %i with the service error code', (code, http) => {
    const { problem, internal } = toProblem(grpcError(code, 'what happened', 'SHEET_NOT_FOUND'));

    expect(problem).toEqual({
      type: 'https://meridian/errors/sheet-not-found',
      title: expect.any(String) as unknown,
      status: http,
      code: 'SHEET_NOT_FOUND',
      detail: 'what happened',
    });
    expect(internal).toBe(false);
  });

  it.each([status.UNAVAILABLE, status.DEADLINE_EXCEEDED])(
    'maps gRPC status %i to 503 SERVICE_UNAVAILABLE',
    (code) => {
      expect(toProblem(grpcError(code, 'No connection established')).problem).toMatchObject({
        status: 503,
        code: 'SERVICE_UNAVAILABLE',
      });
    },
  );

  it('maps a gRPC call timeout to 503 SERVICE_UNAVAILABLE', async () => {
    const timedOut: unknown = await firstValueFrom(NEVER.pipe(timeout(1))).catch((e: unknown) => e);

    expect(toProblem(timedOut).problem).toMatchObject({
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
    });
  });

  it('maps INTERNAL from a service to a 500 without its details', () => {
    const { problem, internal } = toProblem(
      grpcError(status.INTERNAL, 'db password=x', 'INTERNAL'),
    );

    expect(problem).toEqual({
      type: 'https://meridian/errors/internal',
      title: 'Internal Server Error',
      status: 500,
      code: 'INTERNAL',
      detail: 'Something went wrong.',
    });
    expect(internal).toBe(true);
  });

  it('maps a Zod validation error to 400 VALIDATION_FAILED with field paths', () => {
    const result = z.object({ name: z.string() }).safeParse({ name: 1 });

    const { problem } = toProblem(new ZodValidationException(result.error));

    expect(problem).toMatchObject({
      status: 400,
      code: 'VALIDATION_FAILED',
      errors: [{ path: 'name', message: expect.any(String) as unknown }],
    });
  });

  it('keeps the status of an HTTP exception', () => {
    expect(toProblem(new NotFoundException('Cannot GET /api/nope')).problem).toMatchObject({
      status: 404,
      code: 'NOT_FOUND',
      detail: 'Cannot GET /api/nope',
    });
  });

  it('hides the message of a 5xx HTTP exception', () => {
    expect(toProblem(new InternalServerErrorException('response failed its schema'))).toMatchObject(
      {
        problem: { status: 500, code: 'INTERNAL', detail: 'Something went wrong.' },
        internal: true,
      },
    );
  });

  it('maps anything else to a 500 INTERNAL', () => {
    expect(toProblem(new Error('boom'))).toMatchObject({
      problem: { status: 500, code: 'INTERNAL' },
      internal: true,
    });
  });
  it('keeps the code of a ProblemException', () => {
    expect(
      toProblem(new ProblemException(401, 'NOT_AUTHENTICATED', 'Sign in to continue.')),
    ).toEqual({
      problem: {
        type: 'https://meridian/errors/not-authenticated',
        title: 'Unauthorized',
        status: 401,
        code: 'NOT_AUTHENTICATED',
        detail: 'Sign in to continue.',
      },
      internal: false,
    });
  });
});
