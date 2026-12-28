import type { SheetStatus } from '@meridian/api-schemas';
import {
  Avatar,
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  IconButton,
  LabelTag,
  Panel,
  Skeleton,
  StatRow,
} from '@meridian/ui';
import { EllipsisVerticalIcon, ZapIcon } from 'lucide-react';
import { useId, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { Link } from 'react-router';
import type { MessageId } from '../../../shared/i18n';
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog';
import type { PlayerOption, SheetRowView } from '../lib/sheets';
import { labelledStats } from '../lib/stat-labels';
import { AssignDialog } from './AssignDialog';
import { HeroNameDialog, type HeroNameFormProps } from './HeroNameDialog';

export interface CharactersPanelProps {
  isLoading: boolean;
  errorMessageId: MessageId | null;
  onRetry: () => void;
  /** The viewer runs the campaign: every sheet, row menus, "New character". */
  isGm: boolean;
  rows: SheetRowView[];
  /** GM: always. Player: while they have no active sheet here ("Create my character"). */
  canCreate: boolean;
  players: PlayerOption[];
  create: HeroNameFormProps;
  onAssign: (sheetId: string, userId: string | null) => void;
  onSetStatus: (sheetId: string, status: SheetStatus) => void;
  onDelete: (sheetId: string) => void;
  /** The sheet a GM action is running on right now. */
  busySheetId: string | null;
}

/**
 * The campaign screen's Characters panel (character-sheets spec). Rows link to the sheet; the GM
 * also gets a menu per row. Built for a phone at the table: one column, big targets.
 */
export function CharactersPanel({
  isLoading,
  errorMessageId,
  onRetry,
  isGm,
  rows,
  canCreate,
  players,
  create,
  onAssign,
  onSetStatus,
  onDelete,
  busySheetId,
}: CharactersPanelProps) {
  const intl = useIntl();
  const titleId = useId();
  const [assigning, setAssigning] = useState<SheetRowView | null>(null);
  const [deleting, setDeleting] = useState<SheetRowView | null>(null);

  return (
    <Panel as="section" tone="paper-aged" aria-labelledby={titleId} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={titleId}>
          <LabelTag tone="red">
            <FormattedMessage id="sheets.panel.title" />
          </LabelTag>
        </h2>
        {!isLoading && !errorMessageId && canCreate && (
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              create.onOpenChange(true);
            }}
          >
            <FormattedMessage id={isGm ? 'sheets.panel.new' : 'sheets.panel.createMine'} />
          </Button>
        )}
      </div>

      {isLoading ? (
        <div aria-busy="true" className="space-y-3">
          <Skeleton tone="paper" className="h-12 w-full" />
          <Skeleton tone="paper" className="h-12 w-full" />
          <span className="sr-only">
            <FormattedMessage id="common.loading" />
          </span>
        </div>
      ) : errorMessageId ? (
        <div className="space-y-3">
          <p role="alert">
            <FormattedMessage id={errorMessageId} />
          </p>
          <Button variant="paper" onClick={onRetry}>
            <FormattedMessage id="common.retry" />
          </Button>
        </div>
      ) : rows.length === 0 ? (
        <p className="text-ink-muted">
          <FormattedMessage id={isGm ? 'sheets.panel.emptyGm' : 'sheets.panel.emptyPlayer'} />
        </p>
      ) : (
        <ul className="divide-y-2 divide-ink/20">
          {rows.map((row) => (
            <li key={row.id} className="relative py-3">
              {/* The menu sits in the corner, so on a phone the stats get the row's full width. */}
              <div className={row.canManage ? 'space-y-1 sm:pr-16' : 'space-y-1'}>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <div
                    className={`flex min-w-0 flex-wrap items-center gap-2 ${
                      row.canManage ? 'min-h-touch w-full pr-16 sm:min-h-0 sm:w-auto sm:pr-0' : ''
                    }`}
                  >
                    <Link
                      to={row.href}
                      lang={row.heroNameLang}
                      className="font-display text-xl leading-tight font-extrabold uppercase italic underline-offset-4 wrap-anywhere hover:underline focus-visible:focus-ring"
                    >
                      {row.heroName}
                    </Link>
                    {row.isArchived && (
                      <Badge tone="ink">
                        <FormattedMessage id={row.statusLabelId} />
                      </Badge>
                    )}
                  </div>
                  {/* Kept together, with a wider gap: the reserve isn't a fifth stat. */}
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                    <StatRow stats={labelledStats(intl, row.stats)} />
                    <PowerReserveBadge level={row.powerReserve} />
                  </div>
                </div>
                <div className="text-sm">
                  <AssigneeLine row={row} />
                </div>
              </div>
              {row.canManage && (
                <RowMenu
                  row={row}
                  busy={busySheetId === row.id}
                  label={intl.formatMessage({ id: 'sheets.panel.actions' }, { name: row.heroName })}
                  onAssign={() => {
                    setAssigning(row);
                  }}
                  onUnassign={() => {
                    onAssign(row.id, null);
                  }}
                  onSetStatus={(status) => {
                    onSetStatus(row.id, status);
                  }}
                  onDelete={() => {
                    setDeleting(row);
                  }}
                />
              )}
            </li>
          ))}
        </ul>
      )}

      <HeroNameDialog
        titleId={isGm ? 'sheets.new.title' : 'sheets.createMine.title'}
        descriptionId={isGm ? 'sheets.new.description' : 'sheets.createMine.description'}
        {...create}
      />
      {isGm && (
        <>
          <AssignDialog
            open={assigning !== null}
            onOpenChange={(open) => {
              if (!open) setAssigning(null);
            }}
            title={intl.formatMessage(
              { id: 'sheets.assign.title' },
              { name: assigning?.heroName ?? '' },
            )}
            players={players}
            currentUserId={assigning?.assignee?.userId ?? null}
            onAssign={(userId) => {
              if (assigning) onAssign(assigning.id, userId);
            }}
          />
          <ConfirmDialog
            open={deleting !== null}
            onOpenChange={(open) => {
              if (!open) setDeleting(null);
            }}
            title={intl.formatMessage(
              { id: 'sheets.delete.title' },
              { name: deleting?.heroName ?? '' },
            )}
            description={intl.formatMessage({ id: 'sheets.delete.description' })}
            confirmLabel={intl.formatMessage({ id: 'sheets.delete.confirm' })}
            onConfirm={() => {
              if (deleting) onDelete(deleting.id);
            }}
          />
        </>
      )}
    </Panel>
  );
}

/** The level on a filled badge, coloured by how worn out the hero is. */
function PowerReserveBadge({ level }: { level: number }) {
  return (
    <Badge tone={level >= 4 ? 'red' : level >= 2 ? 'yellow' : 'blue'}>
      <ZapIcon aria-hidden fill="currentColor" />
      <span aria-hidden>{level}</span>
      <span className="sr-only">
        <FormattedMessage id="sheets.panel.powerReserve" values={{ level }} />
      </span>
    </Badge>
  );
}

/** "Played by …", "Unassigned", or "Former member" with the name, as written. */
function AssigneeLine({ row }: { row: SheetRowView }) {
  if (!row.assignee) {
    return (
      <span className="text-ink-muted">
        <FormattedMessage id="sheets.panel.unassigned" />
      </span>
    );
  }
  return (
    <span className="flex min-w-0 items-center gap-2">
      <Avatar
        name={row.assignee.name}
        src={row.assignee.avatarUrl}
        lang={row.assignee.nameLang}
        alt=""
        size="sm"
      />
      <span lang={row.assignee.nameLang} className="font-medium wrap-anywhere">
        {row.assignee.name}
      </span>
      {row.assignee.isFormerMember && (
        <Badge tone="paper">
          <FormattedMessage id="sheets.panel.formerMember" />
        </Badge>
      )}
    </span>
  );
}

function RowMenu({
  row,
  busy,
  label,
  onAssign,
  onUnassign,
  onSetStatus,
  onDelete,
}: {
  row: SheetRowView;
  busy: boolean;
  label: string;
  onAssign: () => void;
  onUnassign: () => void;
  onSetStatus: (status: SheetStatus) => void;
  onDelete: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton
          variant="paper"
          label={label}
          icon={<EllipsisVerticalIcon />}
          loading={busy}
          className="absolute top-3 right-0"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={onAssign}>
          <FormattedMessage id="sheets.panel.assign" />
        </DropdownMenuItem>
        {row.assignee && (
          <DropdownMenuItem onSelect={onUnassign}>
            <FormattedMessage id="sheets.panel.unassign" />
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          onSelect={() => {
            onSetStatus(row.isArchived ? 'active' : 'archived');
          }}
        >
          <FormattedMessage id={row.isArchived ? 'sheets.panel.restore' : 'sheets.panel.archive'} />
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onDelete}>
          <FormattedMessage id="sheets.panel.delete" />
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
