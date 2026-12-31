import { parse, TYPE, type MessageFormatElement } from '@formatjs/icu-messageformat-parser';
import { createIntl } from 'react-intl';
import { describe, expect, it } from 'vitest';
import { catalogues, type MessageId } from './messages';

const ids = Object.keys(catalogues.en) as MessageId[];

/** The argument names of a message, and the branches of each of its plurals. */
function inspect(message: string) {
  const args = new Set<string>();
  const plurals: string[][] = [];
  const walk = (elements: MessageFormatElement[]) => {
    for (const element of elements) {
      if (element.type === TYPE.literal || element.type === TYPE.pound) continue;
      if (element.type === TYPE.tag) {
        walk(element.children);
        continue;
      }
      args.add(element.value);
      if (element.type === TYPE.plural) plurals.push(Object.keys(element.options));
      if (element.type === TYPE.plural || element.type === TYPE.select) {
        for (const option of Object.values(element.options)) walk(option.value);
      }
    }
  };
  walk(parse(message));
  return { args: [...args].sort(), plurals };
}

describe('catalogues', () => {
  it('have the same IDs', () => {
    expect(Object.keys(catalogues.uk).sort()).toEqual([...ids].sort());
  });

  it('have no empty text', () => {
    for (const catalogue of Object.values(catalogues)) {
      expect(Object.entries(catalogue).filter(([, text]) => !text.trim())).toEqual([]);
    }
  });

  it('take the same arguments in both languages', () => {
    for (const id of ids) {
      expect([id, inspect(catalogues.uk[id]).args]).toEqual([id, inspect(catalogues.en[id]).args]);
    }
  });

  it('give every Ukrainian plural all its forms', () => {
    for (const id of ids) {
      for (const branches of inspect(catalogues.uk[id]).plurals) {
        expect([id, branches]).toEqual([
          id,
          expect.arrayContaining(['one', 'few', 'many', 'other']),
        ]);
      }
    }
  });

  it('localization › Ukrainian plural forms', () => {
    const intl = createIntl({ locale: 'uk', messages: catalogues.uk });

    expect(
      [1, 2, 5, 21].map((count) => intl.formatMessage({ id: 'campaigns.list.members' }, { count })),
    ).toEqual(['1 учасник', '2 учасники', '5 учасників', '21 учасник']);
  });
});
