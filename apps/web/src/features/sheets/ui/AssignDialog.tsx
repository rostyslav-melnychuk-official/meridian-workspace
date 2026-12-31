import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@meridian/ui';
import { CheckIcon } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import type { PlayerOption } from '../lib/sheets';

export interface AssignDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Already formatted: it holds the hero's name. */
  title: ReactNode;
  players: PlayerOption[];
  /** The player who has the sheet now, if any. */
  currentUserId: string | null;
  onAssign: (userId: string) => void;
}

/** "Who plays this hero?": one big button per player; a tap assigns and closes. */
export function AssignDialog({
  open,
  onOpenChange,
  title,
  players,
  currentUserId,
  onAssign,
}: AssignDialogProps) {
  const intl = useIntl();
  const listLabelId = useId();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent closeLabel={intl.formatMessage({ id: 'common.close' })}>
        <DialogHeader>
          <DialogTitle className="wrap-anywhere">{title}</DialogTitle>
          <DialogDescription>
            <FormattedMessage
              id={players.length ? 'sheets.assign.description' : 'sheets.assign.noPlayers'}
            />
          </DialogDescription>
        </DialogHeader>
        {players.length > 0 && (
          <>
            <h3 id={listLabelId} className="sr-only">
              <FormattedMessage id="sheets.assign.players" />
            </h3>
            <ul aria-labelledby={listLabelId} className="flex flex-col gap-2">
              {players.map((player) => {
                const current = player.userId === currentUserId;
                return (
                  <li key={player.userId}>
                    <Button
                      variant={current ? 'secondary' : 'paper'}
                      className="w-full justify-between"
                      aria-current={current || undefined}
                      onClick={() => {
                        onAssign(player.userId);
                        onOpenChange(false);
                      }}
                    >
                      <span lang={player.nameLang} className="min-w-0 truncate">
                        {player.name}
                      </span>
                      {current && <CheckIcon aria-hidden />}
                    </Button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="paper">
              <FormattedMessage id="common.cancel" />
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
