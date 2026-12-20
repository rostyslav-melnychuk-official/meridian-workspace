import { STATUS_CODES } from 'node:http';
import { Metadata, status as grpcStatus, type ServiceError } from '@grpc/grpc-js';
import type { Problem } from '@meridian/api-schemas';
import { HttpException } from '@nestjs/common';
import { ERROR_CODE_METADATA_KEY } from '@meridian/service-kit/grpc';
import { ZodValidationException } from 'nestjs-zod';
import { TimeoutError } from 'rxjs';
import { ZodError } from 'zod';

/** gRPC status → HTTP status (backend-architecture §6). */
const HTTP_BY_GRPC: Partial<Record<grpcStatus, number>> = {
  [grpcStatus.INVALID_ARGUMENT]: 400,
  [grpcStatus.UNAUTHENTICATED]: 401,
  [grpcStatus.PERMISSION_DENIED]: 403,
  [grpcStatus.NOT_FOUND]: 404,
  [grpcStatus.ALREADY_EXISTS]: 409,
  [grpcStatus.ABORTED]: 409,
  [grpcStatus.FAILED_PRECONDITION]: 422,
  [grpcStatus.UNAVAILABLE]: 503,
  [grpcStatus.DEADLINE_EXCEEDED]: 503,
};

/**
 * An error the gateway itself raises with a stable problem `code` (e.g. 401 NOT_AUTHENTICATED,
 * 403 ORIGIN_NOT_ALLOWED), instead of the code derived from the HTTP status.
 */
export class ProblemException extends HttpException {
  constructor(
    status: number,
    readonly code: string,
    detail: string,
  ) {
    super(detail, status);
  }
}

/** What a failed request returns, before the correlation id is added. */
export type ProblemWithoutCorrelation = Omit<Problem, 'correlationId'>;

/**
 * Any error → an RFC 9457 problem (backend-gateway-endpoint §4). `internal` is true for errors
 * the client can't act on; those are logged with their stack and never leak their message.
 */
export function toProblem(error: unknown): {
  problem: ProblemWithoutCorrelation;
  internal: boolean;
} {
  if (error instanceof ZodValidationException) {
    const zodError = error.getZodError();
    const errors =
      zodError instanceof ZodError
        ? zodError.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
        : [];
    return {
      problem: problem(400, 'VALIDATION_FAILED', 'The request is not valid.', errors),
      internal: false,
    };
  }
  if (error instanceof ProblemException) {
    return { problem: problem(error.getStatus(), error.code, error.message), internal: false };
  }
  if (error instanceof HttpException && error.getStatus() < 500) {
    const status = error.getStatus();
    return { problem: problem(status, codeForHttpStatus(status), error.message), internal: false };
  }
  if (error instanceof TimeoutError) {
    return { problem: unavailable(), internal: false };
  }
  if (isGrpcError(error)) {
    const status = HTTP_BY_GRPC[error.code];
    if (status === 503) return { problem: unavailable(), internal: false };
    if (status !== undefined) {
      const code = errorCodeFrom(error.metadata) ?? codeForHttpStatus(status);
      return { problem: problem(status, code, error.details), internal: false };
    }
  }
  return { problem: problem(500, 'INTERNAL', 'Something went wrong.'), internal: true };
}

function unavailable(): ProblemWithoutCorrelation {
  return problem(503, 'SERVICE_UNAVAILABLE', 'A service is unavailable. Try again shortly.');
}

function problem(
  status: number,
  code: string,
  detail?: string,
  errors?: Problem['errors'],
): ProblemWithoutCorrelation {
  return {
    type: `https://meridian/errors/${code.toLowerCase().replaceAll('_', '-')}`,
    title: STATUS_CODES[status] ?? 'Error',
    status,
    code,
    ...(detail ? { detail } : {}),
    ...(errors ? { errors } : {}),
  };
}

/** `404` → `NOT_FOUND`, from the standard reason phrase. */
function codeForHttpStatus(status: number): string {
  return (STATUS_CODES[status] ?? `HTTP ${status}`).toUpperCase().replace(/[^A-Z0-9]+/g, '_');
}

function isGrpcError(error: unknown): error is ServiceError {
  return (
    error instanceof Error &&
    typeof (error as Partial<ServiceError>).code === 'number' &&
    (error as Partial<ServiceError>).metadata instanceof Metadata
  );
}

function errorCodeFrom(metadata: Metadata): string | undefined {
  const [value] = metadata.get(ERROR_CODE_METADATA_KEY);
  return typeof value === 'string' && value !== '' ? value : undefined;
}
