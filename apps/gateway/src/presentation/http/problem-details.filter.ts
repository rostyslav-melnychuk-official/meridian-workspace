import { Catch, Logger, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import { trace } from '@opentelemetry/api';
import type { Response } from 'express';
import { toProblem } from './problem-details.js';

/** Every error response as application/problem+json with the trace id as correlationId. */
@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemDetailsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const { problem, internal } = toProblem(exception);
    if (internal) {
      this.logger.error({ err: exception }, 'request failed');
    } else if (problem.status >= 500) {
      this.logger.warn({ err: exception, code: problem.code }, 'request failed');
    }
    const correlationId = trace.getActiveSpan()?.spanContext().traceId;
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(problem.status)
      .type('application/problem+json')
      .json(correlationId ? { ...problem, correlationId } : problem);
  }
}
