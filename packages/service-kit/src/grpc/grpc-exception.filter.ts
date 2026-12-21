import { Metadata, status } from '@grpc/grpc-js';
import { Catch, Logger, type ArgumentsHost } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { throwError, type Observable } from 'rxjs';
import { DomainError, type DomainErrorKind } from '../errors/domain-error.js';

/** Metadata key carrying DomainError.code to the caller; the gateway puts it in problem+json. */
export const ERROR_CODE_METADATA_KEY = 'meridian-error-code';

const STATUS_BY_KIND: Record<DomainErrorKind, status> = {
  invalid: status.INVALID_ARGUMENT,
  unauthenticated: status.UNAUTHENTICATED,
  forbidden: status.PERMISSION_DENIED,
  not_found: status.NOT_FOUND,
  conflict: status.ALREADY_EXISTS,
  stale: status.ABORTED,
  precondition: status.FAILED_PRECONDITION,
};

/** What a gRPC handler's error becomes on the wire. */
export interface GrpcErrorReply {
  code: status;
  details: string;
  metadata: Metadata;
}

/** DomainError → its status and code; anything else → INTERNAL with no internal details. */
export function toGrpcError(error: unknown): GrpcErrorReply {
  const metadata = new Metadata();
  if (error instanceof DomainError) {
    metadata.set(ERROR_CODE_METADATA_KEY, error.code);
    return { code: STATUS_BY_KIND[error.kind], details: error.message, metadata };
  }
  metadata.set(ERROR_CODE_METADATA_KEY, 'INTERNAL');
  return { code: status.INTERNAL, details: 'internal error', metadata };
}

/**
 * The one place a gRPC service maps errors to status codes (backend-grpc-endpoint). Register it
 * as APP_FILTER in a gRPC service and connect the microservice with `inheritAppConfig: true`.
 * HTTP requests (the probes) fall through to Nest's default handling.
 */
@Catch()
export class GrpcExceptionFilter extends BaseExceptionFilter {
  private readonly logger = new Logger(GrpcExceptionFilter.name);

  override catch(exception: unknown, host: ArgumentsHost): Observable<never> | undefined {
    if (host.getType() !== 'rpc') {
      super.catch(exception, host);
      return undefined;
    }
    const reply = toGrpcError(exception);
    if (reply.code === status.INTERNAL) {
      this.logger.error({ err: exception }, 'unhandled error in gRPC handler');
    }
    return throwError(() => reply);
  }
}
