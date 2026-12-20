import type { FieldValues, Path, UseFormReturn } from 'react-hook-form';
import { isApiError } from '../api/api-error';
import { isMessageId, type MessageId } from '../i18n';
import { toErrorMessageId } from '../lib/error-message';

/** Backend error codes that belong to one field of a form, e.g. `{ SHEET_NAME_TAKEN: 'name' }`. */
export type FieldCodeMap<T extends FieldValues> = Partial<Record<string, Path<T>>>;

/**
 * Puts a failed submit's errors where the user sees them (frontend-forms): `VALIDATION_FAILED`
 * field problems and codes in `fieldCodes` onto their fields. Returns true when every problem
 * landed on a field, so the form needs no form-level error.
 */
export function applyServerErrors<T extends FieldValues>(
  form: Pick<UseFormReturn<T>, 'setError'>,
  error: unknown,
  fieldCodes: FieldCodeMap<T> = {},
): boolean {
  if (!isApiError(error)) return false;

  if (error.code === 'VALIDATION_FAILED' && error.fieldErrors.length > 0) {
    for (const { path, message } of error.fieldErrors) {
      form.setError(path as Path<T>, {
        type: 'server',
        message: isMessageId(message) ? message : 'error.VALIDATION_FAILED',
      });
    }
    return true;
  }

  const field = fieldCodes[error.code];
  if (field) {
    form.setError(field, { type: 'server', message: `error.${error.code}` });
    return true;
  }
  return false;
}

/** The error to show for the whole form, or null when there is none or it went onto fields. */
export function formLevelErrorId<T extends FieldValues>(
  error: unknown,
  fieldCodes: FieldCodeMap<T> = {},
): MessageId | null {
  if (!isApiError(error)) return toErrorMessageId(error);
  if (error.code === 'VALIDATION_FAILED' && error.fieldErrors.length > 0) return null;
  if (fieldCodes[error.code]) return null;
  return toErrorMessageId(error);
}
