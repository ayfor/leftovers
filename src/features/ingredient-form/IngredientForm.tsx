import { zodResolver } from '@hookform/resolvers/zod';
import { useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { View } from 'react-native';

import { AppText, Button, Chip, Select, TextField, errorMessage, type SelectOption } from '@/components/ui';
import {
  addDays,
  CATEGORIES,
  INGREDIENT_STATES,
  toISODate,
  UNITS,
  urgencyLabel,
  type Category,
  type IngredientState,
  type Unit,
} from '@/domain';
import { useTheme } from '@/hooks/use-theme';

import {
  EXPIRY_CHOICES,
  expiryForChoice,
  formatDay,
  formatQuantity,
  isValidISODate,
  makeIngredientSchema,
  parseAmount,
  suggestedExpiry,
  type IngredientFormValues,
} from './logic';

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const CATEGORY_OPTIONS: SelectOption<Category>[] = CATEGORIES.map((c) => ({ value: c, label: capitalise(c) }));
const STATE_OPTIONS: SelectOption<IngredientState>[] = INGREDIENT_STATES.map((s) => ({
  value: s,
  label: capitalise(s),
}));
const UNIT_OPTIONS: SelectOption<Unit>[] = UNITS.map((u) => ({ value: u, label: u }));

export interface IngredientFormProps {
  mode: 'new' | 'edit';
  defaultValues: IngredientFormValues;
  /** Passed in, never read inside domain code. */
  today: Date;
  /** Edit mode: the amount already used, and whether the item is still active. */
  progress?: { used: number; active: boolean };
  onSubmit: (values: IngredientFormValues) => Promise<void>;
  onCancel?: () => void;
}

/** Shared add and edit form: name, category, quantity and unit, state, expiry. */
export function IngredientForm({ mode, defaultValues, today, progress, onSubmit, onCancel }: IngredientFormProps) {
  const t = useTheme();
  const [submitError, setSubmitError] = useState<string | null>(null);
  // New items follow the suggested shelf life until the user picks a date themselves.
  const [expiryTouched, setExpiryTouched] = useState(mode === 'edit');
  const used = progress?.active ? progress.used : 0;
  const {
    control,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<IngredientFormValues>({ resolver: zodResolver(makeIngredientSchema({ used })), defaultValues });

  const [expiry, quantityText, unit] = useWatch({ control, name: ['expiry', 'quantity', 'unit'] });
  const todayISO = toISODate(today);

  const applySuggestion = (category: Category, state: IngredientState) => {
    if (!expiryTouched) setValue('expiry', suggestedExpiry(category, state, today));
  };

  const setExpiry = (value: string) => {
    setExpiryTouched(true);
    setValue('expiry', value, { shouldValidate: !!errors.expiry });
  };

  const shiftExpiry = (days: number) => {
    const current = expiry.trim();
    setExpiry(addDays(isValidISODate(current) ? current : todayISO, days));
  };

  const submit = handleSubmit(async (values) => {
    setSubmitError(null);
    try {
      await onSubmit(values);
    } catch (e) {
      setSubmitError(errorMessage(e) ?? 'Could not save. Try again.');
    }
  });
  // A second tap before isSubmitting renders would otherwise create the item twice.
  const inFlight = useRef(false);
  const save = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      await submit();
    } finally {
      inFlight.current = false;
    }
  };

  // Changing the unit relabels the stored numbers; it does not convert them.
  const unitWarning =
    mode === 'edit' && unit !== defaultValues.unit
      ? `The amount is not converted. ${defaultValues.quantity} ${defaultValues.unit} becomes ${defaultValues.quantity} ${unit} unless you change the quantity${used > 0 ? ', and the amount already used is relabelled too' : ''}.`
      : null;

  const expiryHint = (() => {
    const value = expiry.trim();
    if (value === '') return 'No expiry date';
    if (!isValidISODate(value)) return undefined;
    return `${formatDay(value, today)} · ${urgencyLabel({ expiry_date: value }, today)}`;
  })();

  const remainingPreview = (() => {
    if (mode !== 'edit' || !progress?.active || progress.used <= 0) return null;
    const q = parseAmount(quantityText);
    if (Number.isNaN(q) || q <= progress.used) return `${formatQuantity(progress.used, unit)} used so far.`;
    return `${formatQuantity(progress.used, unit)} used so far, so ${formatQuantity(q - progress.used, unit)} will remain.`;
  })();

  return (
    <View style={{ gap: t.spacing.xl }}>
      <Controller
        control={control}
        name="name"
        render={({ field }) => (
          <TextField
            label="Name"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            placeholder="Chicken thighs"
            autoCapitalize="sentences"
            autoFocus={mode === 'new'}
            error={errors.name?.message}
            testID="ingredient-name"
          />
        )}
      />

      <Controller
        control={control}
        name="state"
        render={({ field }) => (
          <Select
            label="State"
            options={STATE_OPTIONS}
            value={field.value}
            onChange={(v) => {
              field.onChange(v);
              applySuggestion(getValues('category'), v);
            }}
            error={errors.state?.message}
          />
        )}
      />

      <Controller
        control={control}
        name="category"
        render={({ field }) => (
          <Select
            label="Category"
            options={CATEGORY_OPTIONS}
            value={field.value}
            onChange={(v) => {
              field.onChange(v);
              applySuggestion(v, getValues('state'));
            }}
            error={errors.category?.message}
          />
        )}
      />

      <View style={{ gap: t.spacing.md }}>
        <Controller
          control={control}
          name="quantity"
          render={({ field }) => (
            <TextField
              label="Quantity"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              keyboardType="decimal-pad"
              inputMode="decimal"
              error={errors.quantity?.message}
              hint={remainingPreview ?? undefined}
              testID="ingredient-quantity"
            />
          )}
        />
        <Controller
          control={control}
          name="unit"
          render={({ field }) => (
            <Select label="Unit" options={UNIT_OPTIONS} value={field.value} onChange={field.onChange} error={errors.unit?.message} />
          )}
        />
        {unitWarning ? (
          <AppText variant="small" accessibilityRole="alert" testID="unit-warning">
            {unitWarning}
          </AppText>
        ) : null}
      </View>

      <View style={{ gap: t.spacing.sm }}>
        <AppText variant="label" tone="muted">
          Expiry date
        </AppText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: t.spacing.sm }}>
          {EXPIRY_CHOICES.map((c) => (
            <Chip
              key={c.label}
              label={c.label}
              accessibilityLabel={`Expiry ${c.label.toLowerCase()}`}
              selected={expiry.trim() === expiryForChoice(c.days, today)}
              onPress={() => setExpiry(expiryForChoice(c.days, today))}
            />
          ))}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.sm }}>
          <Button
            label="−1"
            accessibilityLabel="One day earlier"
            variant="quiet"
            onPress={() => shiftExpiry(-1)}
            style={{ marginTop: t.type.label.lineHeight + t.spacing.xs, minWidth: t.minTouch, paddingHorizontal: t.spacing.md }}
          />
          <View style={{ flex: 1 }}>
            <Controller
              control={control}
              name="expiry"
              render={({ field }) => (
                <TextField
                  label="Exact date"
                  value={field.value}
                  onChangeText={(v) => {
                    setExpiryTouched(true);
                    field.onChange(v);
                  }}
                  onBlur={field.onBlur}
                  placeholder="YYYY-MM-DD"
                  autoCapitalize="none"
                  autoCorrect={false}
                  inputMode="numeric"
                  keyboardType="numbers-and-punctuation"
                  maxLength={10}
                  error={errors.expiry?.message}
                  hint={expiryHint}
                  testID="ingredient-expiry"
                />
              )}
            />
          </View>
          <Button
            label="+1"
            accessibilityLabel="One day later"
            variant="quiet"
            onPress={() => shiftExpiry(1)}
            style={{ marginTop: t.type.label.lineHeight + t.spacing.xs, minWidth: t.minTouch, paddingHorizontal: t.spacing.md }}
          />
        </View>
      </View>

      {submitError ? (
        <AppText tone="expired" accessibilityRole="alert">
          {submitError}
        </AppText>
      ) : null}

      <View style={{ gap: t.spacing.sm }}>
        <Button
          label={mode === 'new' ? 'Add ingredient' : 'Save changes'}
          onPress={() => void save()}
          loading={isSubmitting}
          testID="ingredient-submit"
        />
        {onCancel ? <Button label="Cancel" variant="quiet" onPress={onCancel} /> : null}
      </View>
    </View>
  );
}
