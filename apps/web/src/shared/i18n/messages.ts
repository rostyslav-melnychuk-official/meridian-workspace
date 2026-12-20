import en from './messages/en.json';

/** The English catalogue (ADR-006). Another language is another catalogue with the same IDs. */
export const messages = en;

/** A key of the catalogue: hooks return these, UI formats them. */
export type MessageId = keyof typeof en;

export function isMessageId(id: string): id is MessageId {
  return Object.hasOwn(messages, id);
}

// Type-checks every <FormattedMessage id> and formatMessage({ id }) against the catalogue.
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace FormatjsIntl {
    interface Message {
      ids: MessageId;
    }
  }
}
