import { FormattedMessage } from 'react-intl';
import type { MessageId } from '../i18n';
import { contentLang } from '../lib/content-lang';

/**
 * A message with someone's or a hero's `{name}` in it: the name is as written and read in the
 * language of its script, not the app's. Not for attributes (`aria-label`), which are one string.
 */
export function NamedMessage({ id, name }: { id: MessageId; name: string }) {
  return (
    <FormattedMessage id={id} values={{ name: <span lang={contentLang(name)}>{name}</span> }} />
  );
}
