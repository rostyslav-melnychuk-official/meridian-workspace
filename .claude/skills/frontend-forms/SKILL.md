---
name: frontend-forms
description: How to build forms in Meridian's web app. Covers the flat-props pattern (hook owns the React Hook Form instance and submit mutation, container wraps UI in FormProvider, feature UI owns its <form> and layout without importing React Hook Form), shared form components in src/shared/form bound by name, validation with Zod schemas from @meridian/api-schemas using message IDs, and mapping server errors (ApiError.code, VALIDATION_FAILED field errors) onto fields or a form error. Use when adding or changing any form, input field, or form component.
---

# Forms

Read `frontend-architecture` first. Tests for forms: `frontend-testing` ("Testing forms").

Forms use **flat props**: feature UI never sees the form object. The binding to React Hook Form lives once, in the shared form components.

## Who does what

- **The hook owns the form:** `useForm` with `zodResolver(<request schema from @meridian/api-schemas>)`, default values (from the loaded entity when editing), the submit mutation, and server error mapping. It returns `form`, `onSubmit`, `isSubmitting`, `formErrorId` (plus options for selects, etc.).
- **The container** wraps the feature UI in `<FormProvider {...form}>` and passes the rest as props. `FormProvider` renders no HTML.
- **Feature UI** renders its own `<form id=… onSubmit={onSubmit} noValidate>` and decides the layout. It places form components by `name` and gets only flat props. A submit button outside the `<form>` (dialog footer, sticky bar on mobile) uses `form="<form id>"`.
- **Form components** (`src/shared/form/`) read their field with `useController({ name })`, render the UI kit label, input, hint and translated error, and take flat props: `name`, `labelId`, `hintId`, `autoComplete`….

## Validation

- Rules come **only** from the shared Zod schema in `@meridian/api-schemas`, so web and gateway refuse the same input. Schema messages are message IDs (`validation.stat.range`).
- Don't add extra client-only rules in the hook. If a rule is missing, add it to the schema (and the backend refuses it too).
- Domain rules the schema can't express (e.g. "only the GM can rename a sheet") come back as server errors and are mapped below.

## Server errors

```ts
// features/sheets/hooks/useEditSheetForm.ts
export function useEditSheetForm(sheet: SheetResponse) {
  const queryClient = useQueryClient();
  const form = useForm<UpdateSheetRequest>({
    resolver: zodResolver(UpdateSheetRequestSchema),
    defaultValues: toFormValues(sheet),
  });
  const mutation = useMutation({
    mutationFn: (values: UpdateSheetRequest) => updateSheet(sheet.id, values),
    onSuccess: (updated) => {
      queryClient.setQueryData(sheetKeys.detail(sheet.id), updated);
      form.reset(toFormValues(updated));
    },
    onError: (error) => applyServerErrors(form, error),   // shared helper
  });
  return {
    form,
    onSubmit: form.handleSubmit((values) => mutation.mutate(values)),
    isSubmitting: mutation.isPending,
    formErrorId: formLevelErrorId(mutation.error),          // null when the error went onto a field
  };
}
```

`applyServerErrors` (shared):
- `VALIDATION_FAILED` with `fieldErrors` → `form.setError(path, { message: id })` for each.
- Known field-specific codes (a per-form map, e.g. `{ SHEET_NAME_TAKEN: 'name' }`) → that field, message `error.<CODE>`.
- Everything else → `formErrorId = 'error.<CODE>'` shown at the top or bottom of the form.
- `SHEET_VERSION_CONFLICT` → form error with a "reload" action; never silently overwrite.

## Form components

```tsx
// shared/form/TextField.tsx (base for text inputs)
export function TextField({ name, labelId, hintId, type = 'text', autoComplete }: TextFieldProps) {
  const { field, fieldState } = useController({ name });
  const id = useId();
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}><FormattedMessage id={labelId} /></Label>
      <Input id={id} type={type} autoComplete={autoComplete}
             aria-invalid={!!fieldState.error} aria-describedby={`${id}-msg`} {...field} />
      <p id={`${id}-msg`} role={fieldState.error ? 'alert' : undefined}>
        {fieldState.error ? <FormattedMessage id={fieldState.error.message!} />
          : hintId ? <FormattedMessage id={hintId} /> : null}
      </p>
    </div>
  );
}
```

Meridian needs at least: `TextField`, `TextareaField` (ability descriptions, long Ukrainian text), `NumberStepperField` (stats: big − / + buttons for phones, min/max from the schema), `SelectField` (assign a player), `CheckboxField`.

- Add a shared form component when a **second** form needs the same input. A field used by one feature may live in that feature's `ui/`, built the same way.
- Inputs that will hold vault or player-written Ukrainian text set `lang="uk"` and `spellCheck` appropriately.
- Mobile: correct `inputMode` (`numeric` for numbers), labels always visible (no placeholder-only labels), touch targets ≥ 44 px.

## Checklist

- [ ] Hook owns `useForm` + mutation + error mapping; returns flat values.
- [ ] Container only wraps in `FormProvider` and spreads props.
- [ ] Feature UI owns `<form>` and layout, places fields by `name`, doesn't import React Hook Form.
- [ ] Validation only from the api-schemas Zod schema; messages are IDs.
- [ ] Server errors land on the right field or on `formErrorId`; conflicts are explicit.
- [ ] Fields are accessible (label linked, error announced, `aria-invalid`) and phone-friendly.
