import type { Stat } from '@meridian/ui';
import type { IntlShape } from 'react-intl';
import type { StatView } from './sheets';

/** Stats with their names translated, as the UI kit takes them. */
export function labelledStats(intl: IntlShape, stats: readonly StatView[]): Stat[] {
  return stats.map(({ labelId, value, icon, accent }) => ({
    label: intl.formatMessage({ id: labelId }),
    value,
    icon,
    accent,
  }));
}
