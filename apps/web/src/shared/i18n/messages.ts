import type { Permission } from '@meridian/permissions';
import type { Language } from './language';
import en from './messages/en.json';
import uk from './messages/uk.json';

/** A key of the English catalogue: hooks return these, UI formats them. */
export type MessageId = keyof typeof en;

/**
 * One catalogue per language with the same IDs (ADR-006). A key missing from `uk.json` fails the
 * typecheck here; `catalogues.test.ts` checks the rest.
 */
export const catalogues: Record<Language, Record<MessageId, string>> = { en, uk };

export function isMessageId(id: string): id is MessageId {
  return Object.hasOwn(en, id);
}

/** What a permission lets its holder do. A permission without a message fails to compile. */
export function permissionMessageId(permission: Permission): MessageId {
  return `permission.${permission}`;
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
