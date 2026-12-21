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
import type { SyntheticEvent } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { FieldMessage, TextField } from '../../../shared/form';
import type { MessageId } from '../../../shared/i18n';

/** The "new character" form: only the hero name; the rest is filled in on the sheet. */
export interface HeroNameFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (event?: SyntheticEvent) => void;
  isSubmitting: boolean;
  formErrorId: MessageId | null;
}

export interface HeroNameDialogProps extends HeroNameFormProps {
  titleId: MessageId;
  descriptionId: MessageId;
}

const FORM_ID = 'new-character';

/** Placed inside the form's `FormProvider`; the field is bound by name (frontend-forms). */
export function HeroNameDialog({
  titleId,
  descriptionId,
  open,
  onOpenChange,
  onSubmit,
  isSubmitting,
  formErrorId,
}: HeroNameDialogProps) {
  const intl = useIntl();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent closeLabel={intl.formatMessage({ id: 'common.close' })}>
        <DialogHeader>
          <DialogTitle>
            <FormattedMessage id={titleId} />
          </DialogTitle>
          <DialogDescription>
            <FormattedMessage id={descriptionId} />
          </DialogDescription>
        </DialogHeader>
        <form id={FORM_ID} onSubmit={onSubmit} noValidate className="space-y-4">
          <TextField
            name="heroName"
            labelId="sheet.heroName"
            hintId="sheet.heroName.hint"
            autoComplete="off"
          />
          {formErrorId && <FieldMessage id={`${FORM_ID}-error`} error={formErrorId} />}
        </form>
        <DialogFooter>
          <Button type="submit" form={FORM_ID} variant="primary" loading={isSubmitting}>
            <FormattedMessage id="sheets.new.submit" />
          </Button>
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
