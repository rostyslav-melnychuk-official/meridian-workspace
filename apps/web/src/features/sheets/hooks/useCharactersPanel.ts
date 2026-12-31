import { createElement } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  CreateSheetRequestSchema,
  type CreateSheetRequest,
  type SheetStatus,
} from '@meridian/api-schemas';
import { toast } from '@meridian/ui';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useIntl } from 'react-intl';
import { useNavigate, useParams } from 'react-router';
import { applyServerErrors, formLevelErrorId } from '../../../shared/form';
import type { MessageId } from '../../../shared/i18n';
import { appPaths } from '../../../shared/lib/app-paths';
import { toErrorMessageId } from '../../../shared/lib/error-message';
import { canCreateOwnSheet, toPlayerOptions, toSheetRow } from '../lib/sheets';
import type { CharactersPanelProps } from '../ui/CharactersPanel';
import {
  useAssignSheet,
  useCampaignSheets,
  useCreateSheet,
  useDeleteSheet,
  useSetSheetStatus,
  useSheetsCampaign,
} from './sheets.queries';
import { NamedMessage } from '../../../shared/ui/NamedMessage';

/**
 * The Characters panel on `/campaigns/:campaignId` (character-sheets spec "Characters on the
 * campaign screen"). The GM sees every sheet with a row menu and "New character"; a player sees
 * their own sheets and "Create my character" until one is active. Controls come from the API's
 * `myMembership` and `myAccess`; game decides.
 */
export function useCharactersPanel() {
  const { campaignId = '' } = useParams();
  const intl = useIntl();
  const navigate = useNavigate();
  const campaign = useSheetsCampaign(campaignId);
  const list = useCampaignSheets(campaignId);
  const create = useCreateSheet(campaignId);
  const assign = useAssignSheet();
  const setStatus = useSetSheetStatus();
  const remove = useDeleteSheet(campaignId);
  const [isCreateOpen, setCreateOpen] = useState(false);
  const form = useForm<CreateSheetRequest>({
    resolver: zodResolver(CreateSheetRequestSchema),
    defaultValues: { heroName: '' },
  });

  const toastError = (error: unknown) => {
    const id: MessageId = toErrorMessageId(error) ?? 'error.INTERNAL';
    toast.error(intl.formatMessage({ id }));
  };
  const isGm = campaign.data?.myMembership === 'gm';
  const sheets = list.data?.sheets ?? [];
  const busy = [assign, setStatus].find((m) => m.isPending)?.variables.sheetId;

  const props: CharactersPanelProps = {
    isLoading: list.isPending || campaign.isPending,
    errorMessageId: list.data ? null : toErrorMessageId(list.error ?? campaign.error),
    onRetry: () => void list.refetch(),
    isGm,
    rows: sheets.map((sheet) => toSheetRow(campaignId, sheet)),
    canCreate: isGm || canCreateOwnSheet(sheets),
    players: campaign.data ? toPlayerOptions(campaign.data) : [],
    create: {
      open: isCreateOpen,
      onOpenChange: (open) => {
        if (open) {
          form.reset({ heroName: '' });
          create.reset();
        }
        setCreateOpen(open);
      },
      onSubmit: (event) =>
        void form.handleSubmit((values) => {
          create.mutate(values, {
            onSuccess: (sheet) => {
              setCreateOpen(false);
              // A player goes on to fill in their sheet; the GM stays to hand it to a player.
              if (isGm) {
                toast.success(
                  createElement(NamedMessage, {
                    id: 'sheets.new.created',
                    name: sheet.content.heroName,
                  }),
                );
              } else {
                void navigate(appPaths.sheet(campaignId, sheet.id));
              }
            },
            onError: (error) => applyServerErrors(form, error),
          });
        })(event),
      isSubmitting: create.isPending,
      formErrorId: formLevelErrorId(create.error),
    },
    onAssign: (sheetId, userId) => {
      assign.mutate({ sheetId, userId }, { onError: toastError });
    },
    onSetStatus: (sheetId, status: SheetStatus) => {
      setStatus.mutate({ sheetId, status }, { onError: toastError });
    },
    onDelete: (sheetId) => {
      remove.mutate(sheetId, { onError: toastError });
    },
    busySheetId: busy ?? (remove.isPending ? remove.variables : null),
  };
  return { form, props };
}
