import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  PowerReserveTrack,
} from '@meridian/ui';
import type { SyntheticEvent } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { FieldMessage, TextareaField } from '../../../shared/form';
import type { MessageId } from '../../../shared/i18n';
import { POWER_RESERVE_LEVELS } from '../lib/sheets';

export interface PowerReserveDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The level chosen in the pop-up; the sheet keeps its own until this is saved. */
  level: number;
  onLevelChange: (level: number) => void;
  /** The chosen level is another one than the sheet's. */
  canSave: boolean;
  onSubmit: (event?: SyntheticEvent) => void;
  isSubmitting: boolean;
  formErrorId: MessageId | null;
}

const FORM_ID = 'power-reserve';

/**
 * The "Change" button on the sheet and its pop-up (character-sheets spec "Power reserve pop-up"): the whole scale and an
 * optional reason. Placed inside the form's `FormProvider`; the reason is bound by name.
 */
export function PowerReserveDialog({
  open,
  onOpenChange,
  level,
  onLevelChange,
  canSave,
  onSubmit,
  isSubmitting,
  formErrorId,
}: PowerReserveDialogProps) {
  const intl = useIntl();
  const levels = POWER_RESERVE_LEVELS.map(({ titleId, lineId }) => ({
    title: intl.formatMessage({ id: titleId }),
    ...(lineId && { line: intl.formatMessage({ id: lineId }) }),
  }));
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button variant="secondary" size="sm">
          <FormattedMessage id="sheet.powerReserve.change" />
        </Button>
      </DialogTrigger>
      <DialogContent closeLabel={intl.formatMessage({ id: 'common.close' })}>
        <DialogHeader>
          <DialogTitle>
            <FormattedMessage id="sheet.powerReserve.dialog.title" />
          </DialogTitle>
          <DialogDescription>
            <FormattedMessage id="sheet.powerReserve.dialog.description" />
          </DialogDescription>
        </DialogHeader>
        <form id={FORM_ID} onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
          <PowerReserveTrack
            level={level}
            levels={levels}
            label={intl.formatMessage({ id: 'sheet.powerReserve' })}
            onSelect={onLevelChange}
            disabled={isSubmitting}
          />
          <TextareaField
            name="reason"
            labelId="sheet.powerReserve.reason"
            hintId="sheet.powerReserve.reason.hint"
            lang="uk"
            size="sm"
            rows={2}
          />
          {formErrorId && <FieldMessage id={`${FORM_ID}-error`} error={formErrorId} />}
        </form>
        <DialogFooter>
          <Button
            type="submit"
            form={FORM_ID}
            variant="primary"
            loading={isSubmitting}
            disabled={!canSave}
          >
            <FormattedMessage id="sheet.powerReserve.save" />
          </Button>
          <DialogClose asChild>
            <Button variant="paper" disabled={isSubmitting}>
              <FormattedMessage id="common.cancel" />
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
