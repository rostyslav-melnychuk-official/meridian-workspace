import { Badge, Button, LabelTag, Panel, Skeleton } from '@meridian/ui';
import { useId } from 'react';
import { FormattedMessage } from 'react-intl';
import type { MessageId } from '../../../shared/i18n';

export interface SignalCheckProps {
  isLoading: boolean;
  /** A refetch is running while the last answer is still shown. */
  isRefreshing: boolean;
  errorMessageId: MessageId | null;
  correlationId: string | null;
  signal: { message: string; respondedAt: Date } | undefined;
  onRetry: () => void;
}

/** Shows whether headquarters (the backend) answers: loading, failed, or its answer. */
export function SignalCheck({
  isLoading,
  isRefreshing,
  errorMessageId,
  correlationId,
  signal,
  onRetry,
}: SignalCheckProps) {
  const titleId = useId();
  return (
    <Panel as="section" tone="paper-aged" aria-labelledby={titleId} aria-busy={isLoading}>
      <h2 id={titleId} className="mb-4">
        <LabelTag>
          <FormattedMessage id="home.status.title" />
        </LabelTag>
      </h2>
      {isLoading ? (
        <div className="space-y-2">
          <Skeleton tone="paper" className="h-6 w-3/4" />
          <Skeleton tone="paper" className="h-5 w-1/2" />
          <span className="sr-only">
            <FormattedMessage id="common.loading" />
          </span>
        </div>
      ) : errorMessageId ? (
        <div className="space-y-3">
          <p role="alert" className="font-medium text-hero-red-ink">
            <FormattedMessage id={errorMessageId} />
          </p>
          {correlationId && (
            <p className="text-sm text-ink-muted">
              <FormattedMessage id="error.correlation" values={{ id: correlationId }} />
            </p>
          )}
          <Button variant="paper" size="sm" loading={isRefreshing} onClick={onRetry}>
            <FormattedMessage id="common.retry" />
          </Button>
        </div>
      ) : signal ? (
        <div className="space-y-2">
          <p className="text-lg">
            <FormattedMessage
              id="home.status.ok"
              // The headquarters' reply isn't translated (localization spec).
              values={{ message: <span lang="en">{signal.message}</span> }}
            />
          </p>
          <Badge>
            <FormattedMessage id="home.status.respondedAt" values={{ time: signal.respondedAt }} />
          </Badge>
        </div>
      ) : null}
    </Panel>
  );
}
