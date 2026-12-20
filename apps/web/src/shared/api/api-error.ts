/** Codes the client produces itself; every other code is the backend's (problem+json `code`). */
export type ClientErrorCode =
  'NETWORK_ERROR' | 'SERVICE_UNAVAILABLE' | 'INVALID_RESPONSE' | 'INTERNAL';

export interface FieldError {
  /** Dotted field path, as the gateway reports it (e.g. `stats.might`). */
  path: string;
  /** A message ID (api-schemas messages are message IDs). */
  message: string;
}

/**
 * Every failed `apiRequest`: a problem+json response, a network failure, or a response that
 * doesn't match its schema. `code` is stable and maps to the message `error.<code>`.
 */
export class ApiError extends Error {
  override readonly name = 'ApiError';

  constructor(
    /** HTTP status; 0 when no response arrived. */
    readonly status: number,
    readonly code: string,
    options: {
      message?: string;
      /** The trace id: finds the request in Grafana; shown in error reports. */
      correlationId?: string | undefined;
      fieldErrors?: FieldError[] | undefined;
      cause?: unknown;
    } = {},
  ) {
    super(options.message ?? code, { cause: options.cause });
    this.correlationId = options.correlationId;
    this.fieldErrors = options.fieldErrors ?? [];
  }

  readonly correlationId: string | undefined;
  readonly fieldErrors: FieldError[];

  /** Worth trying again: the request may succeed later without any change. */
  get isTransient(): boolean {
    return this.code === 'NETWORK_ERROR' || this.code === 'SERVICE_UNAVAILABLE';
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}
