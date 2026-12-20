import { Skeleton } from '@meridian/ui';
import { FormattedMessage } from 'react-intl';

/** While a lazy screen's code loads (first visit, slow network): its rough shape, no spinner. */
export function RouteLoading() {
  return (
    <div aria-busy="true" className="flex flex-col gap-6 pt-24">
      <Skeleton tone="paper" className="h-16 w-2/3 max-w-md" />
      <Skeleton tone="paper" className="h-28 w-full" />
      <span className="sr-only">
        <FormattedMessage id="common.loading" />
      </span>
    </div>
  );
}
