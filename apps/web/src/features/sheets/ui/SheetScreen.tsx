import {
  Badge,
  Banner,
  Button,
  Doodle,
  LabelTag,
  Panel,
  PortraitFrame,
  PowerReserveCurrent,
  Skeleton,
  StatStrip,
} from '@meridian/ui';
import { useId, type ReactNode } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { Link } from 'react-router';
import type { MessageId } from '../../../shared/i18n';
import { POWER_RESERVE_LEVELS, type SheetView, type WrittenText } from '../lib/sheets';
import { labelledStats } from '../lib/stat-labels';
import { SheetEditForm, type SheetEditFormProps } from './SheetEditForm';

export interface SheetScreenProps {
  isLoading: boolean;
  /** No such sheet, or the viewer doesn't see it. */
  isNotFound: boolean;
  errorMessageId: MessageId | null;
  onRetry: () => void;
  campaignHref: string;
  sheet: SheetView | null;
  /** "Change" with its pop-up; shown only to a viewer who may edit the sheet. */
  powerReserveAction: ReactNode;
  isEditing: boolean;
  onEdit: () => void;
  edit: SheetEditFormProps;
}

/**
 * One character sheet (character-sheets spec "Sheet screen"), laid out like the campaign's paper
 * sheet: names beside a portrait, the four stats beside the power reserve, then signature moves,
 * abilities, limitations, allies and enemies, and origin. Player text is shown as written. "Edit" swaps the read view for the form on the same route.
 */
export function SheetScreen({
  isLoading,
  isNotFound,
  errorMessageId,
  onRetry,
  campaignHref,
  sheet,
  powerReserveAction,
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
        <SheetSkeleton />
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
        <SheetReadView sheet={sheet} powerReserveAction={powerReserveAction} onEdit={onEdit} />
      )}
    </div>
  );
}

/** The sheet's grid: phone order in the DOM, 60/40 rows and then pairs on desktop. */
const TOP_ROW = 'md:grid md:grid-cols-5 md:gap-6';
const PAIR = 'grid gap-6 md:grid-cols-2';

/** Placeholders in the places of the read view's blocks, so loading doesn't shift the layout. */
function SheetSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-6">
      <Skeleton className="h-16 w-full" />
      <div className={`flex gap-4 ${TOP_ROW}`}>
        <Skeleton className="h-40 flex-1 md:col-span-3 md:h-72" />
        <Skeleton className="h-32 w-24 md:col-span-2 md:h-72 md:w-56 md:justify-self-center" />
      </div>
      <div className={`flex flex-col gap-6 ${TOP_ROW}`}>
        <Skeleton className="h-36 md:col-span-3" />
        <Skeleton className="h-36 md:col-span-2" />
      </div>
      <Skeleton className="h-40 w-full" />
      <div className={PAIR}>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-36" />
        ))}
      </div>
      <span className="sr-only">
        <FormattedMessage id="common.loading" />
      </span>
    </div>
  );
}

function SheetReadView({
  sheet,
  powerReserveAction,
  onEdit,
}: {
  sheet: SheetView;
  powerReserveAction: ReactNode;
  onEdit: () => void;
}) {
  const intl = useIntl();
  const reserve = POWER_RESERVE_LEVELS[sheet.powerReserve];

  return (
    <>
      <SheetBar sheet={sheet} onEdit={onEdit} />

      <div className={`flex items-start gap-4 ${TOP_ROW}`}>
        <Panel as="section" className="min-w-0 flex-1 self-stretch md:col-span-3">
          <dl className="flex h-full flex-col justify-center gap-5">
            <NameLine labelId="sheet.heroName">
              <h1
                lang={sheet.heroName.lang}
                className="font-display text-3xl leading-tight font-black wrap-anywhere uppercase italic md:text-5xl"
              >
                {sheet.heroName.text}
              </h1>
            </NameLine>
            <NameLine labelId="sheet.realName">
              <span lang={sheet.realName?.lang} className="text-lg wrap-anywhere md:text-xl">
                {sheet.realName ? (
                  sheet.realName.text
                ) : (
                  <span className="text-ink-muted">
                    <FormattedMessage id="sheet.realName.unknown" />
                  </span>
                )}
              </span>
            </NameLine>
          </dl>
        </Panel>
        <PortraitFrame className="mt-2 w-24 shrink-0 md:col-span-2 md:w-56 md:justify-self-center" />
      </div>

      <div className={`flex flex-col gap-6 ${TOP_ROW}`}>
        <section
          aria-label={intl.formatMessage({ id: 'sheet.stats' })}
          className="min-w-0 md:col-span-3"
        >
          <StatStrip stats={labelledStats(intl, sheet.stats)} className="md:h-full" />
        </section>
        <Block labelId="sheet.powerReserve" tag="red" tone="paper" className="md:col-span-2">
          {reserve && (
            <PowerReserveCurrent
              level={sheet.powerReserve}
              title={intl.formatMessage({ id: reserve.titleId })}
              {...(reserve.lineId && { line: intl.formatMessage({ id: reserve.lineId }) })}
              action={sheet.canEdit ? powerReserveAction : null}
            />
          )}
        </Block>
      </div>

      <SignatureMoves items={sheet.signatureMoves} />

      <div className={PAIR}>
        <Block labelId="sheet.abilities">
          <WrittenBlock text={sheet.abilities} />
        </Block>
        <Block labelId="sheet.limitations">
          <WrittenBlock text={sheet.limitations} />
        </Block>
        <Block labelId="sheet.alliesAndEnemies" doodle="scribble-x">
          <WrittenList items={sheet.alliesAndEnemies} className="marker:text-ink" />
        </Block>
        <Block labelId="sheet.origin" doodle="star">
          <WrittenBlock text={sheet.origin} />
        </Block>
      </div>
    </>
  );
}

/** The slim bar above the sheet: who plays the hero, whether it is archived, and "Edit sheet". */
function SheetBar({ sheet, onEdit }: { sheet: SheetView; onEdit: () => void }) {
  return (
    <Panel className="flex flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6 sm:py-2">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        <p className="wrap-anywhere">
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
          <>
            <Badge tone="ink" tilt="right">
              <FormattedMessage id="sheet.archived" />
            </Badge>
            <p className="text-sm">
              <FormattedMessage id="sheet.archivedHint" />
            </p>
          </>
        )}
      </div>
      {sheet.canEdit && (
        <Button variant="primary" size="sm" onClick={onEdit}>
          <FormattedMessage id="sheet.edit" />
        </Button>
      )}
    </Panel>
  );
}

/** A name on a ruled line with its black label tag: beside it on desktop, above it on a phone. */
function NameLine({ labelId, children }: { labelId: MessageId; children: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-1 md:flex-row md:items-end md:gap-4">
      <dt className="shrink-0 md:w-28">
        <LabelTag>
          <FormattedMessage id={labelId} />
        </LabelTag>
      </dt>
      <dd className="w-full min-w-0 flex-1 border-b-2 border-ink pb-1">{children}</dd>
    </div>
  );
}

/** What the hero is known for: the one block with a red frame, right after the top rows. */
function SignatureMoves({ items }: { items: WrittenText[] }) {
  const titleId = useId();
  return (
    <Panel
      as="section"
      tone="paper-aged"
      accent="red"
      aria-labelledby={titleId}
      className="flex flex-col items-start gap-4"
    >
      <Banner id={titleId} tone="ink-red">
        <FormattedMessage id="sheet.signatureMoves" />
      </Banner>
      <Doodle shape="bolt" className="absolute -top-5 right-4 rotate-12 text-hero-yellow" />
      <WrittenList items={items} className="marker:text-hero-red" />
    </Panel>
  );
}

/** A labelled piece of paper with one part of the sheet. */
function Block({
  labelId,
  tag = 'ink',
  tone = 'paper-aged',
  doodle,
  className,
  children,
}: {
  labelId: MessageId;
  tag?: 'ink' | 'red';
  tone?: 'paper' | 'paper-aged';
  /** Scribbled on the top edge. */
  doodle?: 'star' | 'scribble-x';
  className?: string;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <Panel
      as="section"
      tone={tone}
      aria-labelledby={titleId}
      className={`flex min-w-0 flex-col gap-3 ${className ?? ''}`}
    >
      <h2 id={titleId}>
        <LabelTag tone={tag}>
          <FormattedMessage id={labelId} />
        </LabelTag>
      </h2>
      {doodle && (
        <Doodle shape={doodle} className="absolute -top-4 right-4 size-10 text-hero-red" />
      )}
      {children}
    </Panel>
  );
}

function NotFilledIn() {
  return (
    <p className="text-ink-muted">
      <FormattedMessage id="sheet.empty" />
    </p>
  );
}

/** Player text as written, on notebook rules. */
function WrittenBlock({ text }: { text: WrittenText | null }) {
  if (!text) return <NotFilledIn />;
  return (
    <p lang={text.lang} className="lined whitespace-pre-line wrap-anywhere">
      {text.text}
    </p>
  );
}

/** Player-written items as written, on notebook rules; `className` colours the dots. */
function WrittenList({ items, className }: { items: WrittenText[]; className: string }) {
  if (items.length === 0) return <NotFilledIn />;
  return (
    <ul className={`w-full list-disc pl-5 ${className}`}>
      {items.map((item, index) => (
        <li key={index} lang={item.lang} className="lined wrap-anywhere">
          {item.text}
        </li>
      ))}
    </ul>
  );
}
