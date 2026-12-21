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

/** A dialog with one form: the campaign's name (create and rename). */
export interface CampaignNameFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (event?: SyntheticEvent) => void;
  isSubmitting: boolean;
  formErrorId: MessageId | null;
}

export interface CampaignNameDialogProps extends CampaignNameFormProps {
  formId: string;
  titleId: MessageId;
  descriptionId?: MessageId;
  submitId: MessageId;
}

/** Placed inside the form's `FormProvider`; the field is bound by name (frontend-forms). */
export function CampaignNameDialog({
  formId,
  titleId,
  descriptionId,
  submitId,
  open,
  onOpenChange,
  onSubmit,
  isSubmitting,
  formErrorId,
}: CampaignNameDialogProps) {
  const intl = useIntl();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        closeLabel={intl.formatMessage({ id: 'campaigns.dialog.close' })}
        {...(descriptionId ? {} : { 'aria-describedby': undefined })}
      >
        <DialogHeader>
          <DialogTitle>
            <FormattedMessage id={titleId} />
          </DialogTitle>
          {descriptionId && (
            <DialogDescription>
              <FormattedMessage id={descriptionId} />
            </DialogDescription>
          )}
        </DialogHeader>
        <form id={formId} onSubmit={onSubmit} noValidate className="space-y-4">
          <TextField
            name="name"
            labelId="campaigns.name.label"
            hintId="campaigns.name.hint"
            autoComplete="off"
          />
          {formErrorId && <FieldMessage id={`${formId}-error`} error={formErrorId} />}
        </form>
        <DialogFooter>
          <Button type="submit" form={formId} variant="primary" loading={isSubmitting}>
            <FormattedMessage id={submitId} />
          </Button>
          <DialogClose asChild>
            <Button variant="paper">
              <FormattedMessage id="campaigns.dialog.cancel" />
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
