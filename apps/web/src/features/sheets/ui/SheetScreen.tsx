import {
  Badge,
  Banner,
  Button,
  LabelTag,
  Panel,
  PowerReserveTrack,
  Skeleton,
  StatTile,
} from '@meridian/ui';
import { useId, type ReactNode } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { Link } from 'react-router';
import type { MessageId } from '../../../shared/i18n';
import { POWER_RESERVE_LEVELS, type SheetView } from '../lib/sheets';
import { SheetEditForm, type SheetEditFormProps } from './SheetEditForm';

export interface SheetScreenProps {
  isLoading: boolean;
  /** No such sheet, or the viewer doesn't see it. */
  isNotFound: boolean;
  errorMessageId: MessageId | null;
  onRetry: () => void;
  campaignHref: string;
  sheet: SheetView | null;
  /** The quick power-reserve tap; absent when the viewer can't change it. */
  onPowerReserve: ((level: number) => void) | undefined;
  isEditing: boolean;
  onEdit: () => void;
  edit: SheetEditFormProps;
}

/**
 * One character sheet (character-sheets spec "Sheet screen"), laid out like the campaign's paper
 * sheet: names, the four stats, the power-reserve track, texts and lists. Player text is shown as
 * written. "Edit" swaps the read view for the form on the same route.
 */
export function SheetScreen({
  isLoading,
  isNotFound,
  errorMessageId,
  onRetry,
  campaignHref,
  sheet,
  onPowerReserve,
  isEditing,
  onEdit,
  edit,
}: SheetScreenProps) {
  return (
    <div className="flex flex-col gap-6">
      <Button asChild variant="paper" size="sm" className="self-start">
        <Link to={campaignHref}>
          <FormattedMessage id="sheet.back" />
        </Link>
      </Button>
      {isLoading ? (
        <Panel tone="paper-aged" aria-busy="true" className="space-y-3">
          <Skeleton tone="paper" className="h-12 w-2/3" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} tone="paper" className="h-36" />
            ))}
          </div>
          <Skeleton tone="paper" className="h-48 w-full" />
          <span className="sr-only">
            <FormattedMessage id="common.loading" />
          </span>
        </Panel>
      ) : isNotFound ? (
        <Panel edge="torn">
          <p role="alert">
            <FormattedMessage id="sheet.notFound" />
          </p>
        </Panel>
      ) : errorMessageId || !sheet ? (
        <Panel edge="torn" className="space-y-4">
          <p role="alert">
            <FormattedMessage id={errorMessageId ?? 'error.INTERNAL'} />
          </p>
          <Button variant="paper" onClick={onRetry}>
            <FormattedMessage id="common.retry" />
          </Button>
        </Panel>
      ) : isEditing ? (
        <SheetEditForm {...edit} />
      ) : (
        <SheetReadView sheet={sheet} onPowerReserve={onPowerReserve} onEdit={onEdit} />
      )}
    </div>
  );
}

function SheetReadView({
  sheet,
  onPowerReserve,
  onEdit,
}: {
  sheet: SheetView;
  onPowerReserve: ((level: number) => void) | undefined;
  onEdit: () => void;
}) {
  const intl = useIntl();
  const statsTitleId = useId();
  const reserveTitleId = useId();
  const levels = POWER_RESERVE_LEVELS.map(({ titleId, lineId }) => ({
    title: intl.formatMessage({ id: titleId }),
    ...(lineId && { line: intl.formatMessage({ id: lineId }) }),
  }));

  return (
    <>
      <header>
        <Panel className="flex flex-col gap-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <Banner
              as="h1"
              size="lg"
              tilt="left"
              lang={sheet.heroName.lang}
              className="max-w-full wrap-anywhere"
            >
              {sheet.heroName.text}
            </Banner>
            {sheet.canEdit && (
              <Button variant="primary" onClick={onEdit}>
                <FormattedMessage id="sheet.edit" />
              </Button>
            )}
          </div>
          <dl className="grid gap-1 sm:grid-cols-[auto_1fr] sm:gap-x-4">
            <dt className="font-display font-extrabold uppercase italic">
              <FormattedMessage id="sheet.realName" />
            </dt>
            <dd className="wrap-anywhere" lang={sheet.realName?.lang}>
              {sheet.realName ? (
                sheet.realName.text
              ) : (
                <span className="text-ink-muted">
                  <FormattedMessage id="sheet.realName.unknown" />
                </span>
              )}
            </dd>
          </dl>
          <p className="text-sm">
            {sheet.assignee ? (
              <FormattedMessage
                id="sheet.playedBy"
                values={{
                  name: (
                    <span lang={sheet.assignee.nameLang} className="font-medium">
                      {sheet.assignee.name}
                    </span>
                  ),
                }}
              />
            ) : (
              <span className="text-ink-muted">
                <FormattedMessage id="sheet.unassigned" />
              </span>
            )}
          </p>
          {sheet.isArchived && (
            <div className="flex flex-wrap items-center gap-3">
              <Badge tone="ink" tilt="right">
                <FormattedMessage id="sheet.archived" />
              </Badge>
              <p className="text-sm">
                <FormattedMessage id="sheet.archivedHint" />
              </p>
            </div>
          )}
        </Panel>
      </header>

      <section aria-labelledby={statsTitleId} className="flex flex-col gap-3">
        <h2 id={statsTitleId}>
          <LabelTag tone="red">
            <FormattedMessage id="sheet.stats" />
          </LabelTag>
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {sheet.stats.map((stat) => (
            <StatTile
              key={stat.key}
              label={intl.formatMessage({ id: stat.labelId })}
              value={stat.value}
              icon={stat.icon}
              accent={stat.accent}
            />
          ))}
        </div>
      </section>

      <Panel
        as="section"
        tone="paper-aged"
        aria-labelledby={reserveTitleId}
        className="flex flex-col gap-3"
      >
        <h2 id={reserveTitleId}>
          <LabelTag>
            <FormattedMessage id="sheet.powerReserve" />
          </LabelTag>
        </h2>
        <PowerReserveTrack
          level={sheet.powerReserve}
          levels={levels}
          label={intl.formatMessage({ id: 'sheet.powerReserve' })}
          {...(onPowerReserve && { onSelect: onPowerReserve })}
        />
      </Panel>

      <div className="grid gap-6 md:grid-cols-3">
        {sheet.texts.map((text) => (
          <TextPanel key={text.key} labelId={text.labelId}>
            {text.text ? (
              <p lang={text.text.lang} className="whitespace-pre-line wrap-anywhere">
                {text.text.text}
              </p>
            ) : null}
          </TextPanel>
        ))}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {sheet.lists.map((list) => (
          <TextPanel key={list.key} labelId={list.labelId}>
            {list.items.length > 0 ? (
              <ul className="list-disc space-y-1 pl-5">
                {list.items.map((item, index) => (
                  <li key={index} lang={item.lang} className="wrap-anywhere">
                    {item.text}
                  </li>
                ))}
              </ul>
            ) : null}
          </TextPanel>
        ))}
      </div>
    </>
  );
}

/** A labelled paper panel; "Not filled in yet." when empty. */
function TextPanel({ labelId, children }: { labelId: MessageId; children: ReactNode }) {
  const titleId = useId();
  return (
    <Panel as="section" aria-labelledby={titleId} className="flex flex-col gap-3">
      <h2 id={titleId}>
        <LabelTag>
          <FormattedMessage id={labelId} />
        </LabelTag>
      </h2>
      {children ?? (
        <p className="text-ink-muted">
          <FormattedMessage id="sheet.empty" />
        </p>
      )}
    </Panel>
  );
}
