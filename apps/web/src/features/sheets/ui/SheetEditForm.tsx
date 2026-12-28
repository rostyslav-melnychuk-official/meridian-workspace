import { Button, formatSigned, LabelTag, Panel } from '@meridian/ui';
import { useId, type SyntheticEvent } from 'react';
import { FormattedMessage } from 'react-intl';
import {
  FieldMessage,
  StepperField,
  TextareaField,
  TextField,
  TextListField,
} from '../../../shared/form';
import type { MessageId } from '../../../shared/i18n';
import { SHEET_LIMITS, STATS } from '../lib/sheets';

export interface SheetEditFormProps {
  onSubmit: (event?: SyntheticEvent) => void;
  onCancel: () => void;
  isSubmitting: boolean;
  formErrorId: MessageId | null;
  /** Someone else saved meanwhile: offer to reload (the input stays until then). */
  isConflict: boolean;
  onReload: () => void;
  isReloading: boolean;
}

const FORM_ID = 'edit-sheet';

/**
 * The whole sheet as a form, in the order of the read view (frontend-forms). Placed inside the
 * form's `FormProvider`; fields are bound by name. Save and Cancel stay in reach at the bottom of
 * a phone screen.
 */
export function SheetEditForm({
  onSubmit,
  onCancel,
  isSubmitting,
  formErrorId,
  isConflict,
  onReload,
  isReloading,
}: SheetEditFormProps) {
  const statsLabelId = useId();
  return (
    <form id={FORM_ID} onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      <h1 className="sr-only">
        <FormattedMessage id="sheet.form.title" />
      </h1>
      <Panel className="flex flex-col gap-4">
        <TextField
          name="heroName"
          labelId="sheet.heroName"
          hintId="sheet.heroName.hint"
          autoComplete="off"
          lang="uk"
        />
        <TextField name="realName" labelId="sheet.realName" autoComplete="off" lang="uk" />
      </Panel>

      <Panel
        role="group"
        aria-labelledby={statsLabelId}
        tone="paper-aged"
        className="flex flex-col gap-4"
      >
        <LabelTag tone="red" className="self-start">
          <span id={statsLabelId}>
            <FormattedMessage id="sheet.stats" />
          </span>
        </LabelTag>
        <div className="grid gap-4 sm:grid-cols-2">
          {STATS.map((stat) => (
            <StepperField
              key={stat.key}
              name={stat.key}
              labelId={stat.labelId}
              min={SHEET_LIMITS.statMin}
              max={SHEET_LIMITS.statMax}
              formatValue={formatSigned}
            />
          ))}
        </div>
      </Panel>

      <Panel tone="paper-aged" accent="red">
        <TextListField
          name="signatureMoves"
          labelId="sheet.signatureMoves"
          hintId="sheet.form.listHint"
          addLabelId="sheet.form.addMove"
          maxItems={SHEET_LIMITS.listMaxItems}
          lang="uk"
        />
      </Panel>

      <Panel className="flex flex-col gap-4">
        <TextareaField name="abilities" labelId="sheet.abilities" lang="uk" rows={4} />
        <TextareaField name="limitations" labelId="sheet.limitations" lang="uk" rows={4} />
      </Panel>

      <Panel tone="paper-aged">
        <TextListField
          name="alliesAndEnemies"
          labelId="sheet.alliesAndEnemies"
          hintId="sheet.form.listHint"
          addLabelId="sheet.form.addAllyOrEnemy"
          maxItems={SHEET_LIMITS.listMaxItems}
          lang="uk"
        />
      </Panel>

      <Panel>
        <TextareaField name="origin" labelId="sheet.origin" lang="uk" rows={4} />
      </Panel>

      {formErrorId && (
        <Panel edge="torn" className="flex flex-col gap-3">
          <FieldMessage id={`${FORM_ID}-error`} error={formErrorId} />
          {isConflict && (
            <Button
              variant="secondary"
              className="self-start"
              loading={isReloading}
              onClick={onReload}
            >
              <FormattedMessage id="sheet.form.reload" />
            </Button>
          )}
        </Panel>
      )}

      <div className="sticky bottom-0 -mx-4 flex gap-3 border-t-3 border-ink bg-paper px-4 py-3 sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
        <Button
          type="submit"
          variant="primary"
          loading={isSubmitting}
          className="flex-1 sm:flex-none"
        >
          <FormattedMessage id="sheet.form.save" />
        </Button>
        <Button variant="paper" onClick={onCancel} className="flex-1 sm:flex-none">
          <FormattedMessage id="sheet.form.cancel" />
        </Button>
      </div>
    </form>
  );
}
