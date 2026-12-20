import { isApiError } from '../api/api-error';
import { isMessageId, type MessageId } from '../i18n/messages';

/**
 * Any error → the message to show (frontend-architecture §5): `error.<CODE>` when the catalogue
 * has it, else `error.INTERNAL`. `null` when there's no error.
 */
export function toErrorMessageId(error: unknown): MessageId | null {
  if (error === null || error === undefined) return null;
  if (isApiError(error)) {
    const id = `error.${error.code}`;
    if (isMessageId(id)) return id;
  }
  return 'error.INTERNAL';
}

/** The correlation id to show next to an error, when the server sent one. */
export function toCorrelationId(error: unknown): string | null {
  return isApiError(error) ? (error.correlationId ?? null) : null;
}
