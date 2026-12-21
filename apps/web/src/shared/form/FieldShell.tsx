import { LabelTag } from '@meridian/ui';
import type { ReactNode } from 'react';
import { FormattedMessage } from 'react-intl';
import { isMessageId, type MessageId } from '../i18n';

export interface FieldShellProps {
  /** The input's id, linked from the label. */
  inputId: string;
  /**
   * The label's own id, for inputs a `<label for>` can't name (a `spinbutton` div, a group):
   * they point at it with `aria-labelledby`.
   */
  labelElementId?: string;
  /** The id of the hint/error line (see `describedBy`). */
  messageId: string;
  labelId: MessageId;
  hintId?: MessageId | undefined;
  /** The field's error: a message ID from the schema or the server. */
  error?: string | undefined;
  children: ReactNode;
}

/** Label tag above, input in the middle, hint or announced error below. */
export function FieldShell({
  inputId,
  labelElementId,
  messageId,
  labelId,
  hintId,
  error,
  children,
}: FieldShellProps) {
  return (
    <div className="flex flex-col gap-2">
      <LabelTag asChild className="self-start">
        <label id={labelElementId} htmlFor={inputId}>
          <FormattedMessage id={labelId} />
        </label>
      </LabelTag>
      {children}
      <FieldMessage id={messageId} hintId={hintId} error={error} />
    </div>
  );
}

/** The input's `aria-describedby`: only when there is a hint or an error to read out. */
export function describedBy(
  messageId: string,
  hintId: MessageId | undefined,
  error: string | undefined,
): string | undefined {
  return hintId || error ? messageId : undefined;
}

/** The line under a field: the error (announced) when there is one, otherwise the hint. */
export function FieldMessage({
  id,
  hintId,
  error,
}: {
  id: string;
  hintId?: MessageId | undefined;
  error?: string | undefined;
}) {
  if (error) {
    return (
      <p id={id} role="alert" className="text-sm font-medium text-hero-red-ink">
        <FormattedMessage id={toMessageId(error)} />
      </p>
    );
  }
  if (!hintId) return null;
  return (
    <p id={id} className="text-sm text-ink-muted">
      <FormattedMessage id={hintId} />
    </p>
  );
}

/** Schema and server messages are message IDs; anything else is a bug, shown generically. */
function toMessageId(message: string): MessageId {
  if (isMessageId(message)) return message;
  console.error(`Field error is not a message ID: ${message}`);
  return 'error.VALIDATION_FAILED';
}
