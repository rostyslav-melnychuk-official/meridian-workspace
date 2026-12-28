import { zodResolver } from '@hookform/resolvers/zod';
import {
  SheetContentSchema,
  type SheetContent,
  type SheetContentInput,
} from '@meridian/api-schemas';
import { useState } from 'react';
import { useForm, type UseFormReturn } from 'react-hook-form';
import { useParams } from 'react-router';
import { isApiError } from '../../../shared/api';
import { applyServerErrors, formLevelErrorId } from '../../../shared/form';
import { appPaths } from '../../../shared/lib/app-paths';
import { toErrorMessageId } from '../../../shared/lib/error-message';
import { toFormValues, toSheetView } from '../lib/sheets';
import type { SheetScreenProps } from '../ui/SheetScreen';
import { useSheet, useUpdateSheet } from './sheets.queries';

/**
 * The gateway checks `{ version, content }`, so its field paths start with `content.`; the form
 * edits the content alone.
 */
function contentErrors(form: UseFormReturn<SheetContentInput, unknown, SheetContent>) {
  return {
    setError: (path: string, error: Parameters<typeof form.setError>[1]) => {
      form.setError(path.replace(/^content\./, '') as keyof SheetContentInput, error);
    },
  };
}

/**
 * `/campaigns/:campaignId/sheets/:sheetId` (character-sheets spec "Sheet screen"): the read view,
 * and "Edit" opening the form on the same route. Whether the viewer may edit comes from the API's `myAccess`; game decides.
 */
export function useSheetScreen() {
  const { campaignId = '', sheetId = '' } = useParams();
  const query = useSheet(sheetId);
  const update = useUpdateSheet(sheetId);
  // The version the open form started from; null while reading.
  const [editVersion, setEditVersion] = useState<number | null>(null);
  const form = useForm<SheetContentInput, unknown, SheetContent>({
    resolver: zodResolver(SheetContentSchema),
  });

  const isNotFound =
    !query.data && isApiError(query.error) && query.error.code === 'SHEET_NOT_FOUND';
  const sheet = query.data ? toSheetView(query.data) : null;
  const isConflict = isApiError(update.error) && update.error.code === 'SHEET_VERSION_CONFLICT';

  const startEditing = (from = query.data) => {
    if (!from) return;
    form.reset(toFormValues(from));
    update.reset();
    setEditVersion(from.version);
  };

  const props: Omit<SheetScreenProps, 'powerReserveAction'> = {
    isLoading: query.isPending,
    isNotFound,
    errorMessageId: query.data || isNotFound ? null : toErrorMessageId(query.error),
    onRetry: () => void query.refetch(),
    campaignHref: appPaths.campaign(campaignId),
    sheet,
    isEditing: editVersion !== null && sheet?.canEdit === true,
    onEdit: () => {
      startEditing();
    },
    edit: {
      onSubmit: (event) =>
        void form.handleSubmit((content) => {
          if (editVersion === null) return;
          update.mutate(
            { version: editVersion, content },
            {
              onSuccess: () => {
                setEditVersion(null);
              },
              onError: (error) => applyServerErrors(contentErrors(form), error),
            },
          );
        })(event),
      onCancel: () => {
        setEditVersion(null);
        update.reset();
      },
      isSubmitting: update.isPending,
      formErrorId: formLevelErrorId(update.error),
      isConflict,
      // Only now is the user's input replaced, by what is saved (spec "Version conflict on save").
      onReload: () => {
        void query.refetch().then(({ data }) => {
          startEditing(data);
        });
      },
      isReloading: query.isFetching,
    },
  };
  return { form, props };
}
