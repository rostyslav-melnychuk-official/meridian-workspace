import { zodResolver } from '@hookform/resolvers/zod';
import { SetPowerReserveRequestSchema, type SetPowerReserveRequest } from '@meridian/api-schemas';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useParams } from 'react-router';
import { applyServerErrors, formLevelErrorId } from '../../../shared/form';
import type { PowerReserveDialogProps } from '../ui/PowerReserveDialog';
import { useSetPowerReserve, useSheet } from './sheets.queries';

/**
 * The power reserve pop-up on the sheet screen (character-sheets spec "Power reserve pop-up").
 * It starts from the sheet's level each time it opens, sends nothing until it is saved, and stays
 * open with the user's input when the change is refused.
 */
export function usePowerReserveDialog() {
  const { sheetId = '' } = useParams();
  const sheet = useSheet(sheetId);
  const setPowerReserve = useSetPowerReserve(sheetId);
  const [isOpen, setOpen] = useState(false);
  const current = sheet.data?.content.powerReserve ?? 0;
  const form = useForm<SetPowerReserveRequest>({
    resolver: zodResolver(SetPowerReserveRequestSchema),
    defaultValues: { level: current, reason: '' },
  });
  const level = useWatch({ control: form.control, name: 'level' });
  const canSave = level !== current;

  const props: PowerReserveDialogProps = {
    open: isOpen,
    onOpenChange: (open) => {
      // Closing while it saves would hide a refusal.
      if (setPowerReserve.isPending) return;
      if (open) {
        form.reset({ level: current, reason: '' });
        setPowerReserve.reset();
      }
      setOpen(open);
    },
    level,
    onLevelChange: (next) => {
      form.setValue('level', next);
    },
    canSave,
    onSubmit: (event) =>
      void form.handleSubmit((body) => {
        if (!canSave) return;
        setPowerReserve.mutate(body, {
          onSuccess: () => {
            setOpen(false);
          },
          onError: (error) => applyServerErrors(form, error),
        });
      })(event),
    isSubmitting: setPowerReserve.isPending,
    formErrorId: formLevelErrorId(setPowerReserve.error),
  };
  return { form, props };
}
