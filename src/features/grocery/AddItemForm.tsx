import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';
import { z } from 'zod';

import { AppText, Button, Select, TextField, errorMessage } from '@/components/ui';
import { useAddGroceryItem } from '@/data';
import { normaliseKey, UNITS, type Unit } from '@/domain';
import { useTheme } from '@/hooks/use-theme';

import { parseQuantity, quantityError } from './logic';

const schema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Name the item')
    .max(80, 'Keep it under 80 characters')
    .refine((n) => normaliseKey(n) !== '', 'Use letters or numbers'),
  quantity: z.string().superRefine((q, ctx) => {
    const message = quantityError(q);
    if (message) ctx.addIssue({ code: 'custom', message });
  }),
  unit: z.enum(UNITS),
});
type Values = z.infer<typeof schema>;

const UNIT_OPTIONS = UNITS.map((u) => ({ value: u, label: u }));

/** Adds an item to a list by hand. The key is normaliseKey(name). */
export function AddItemForm({ listId, onDone }: { listId: string; onDone: () => void }) {
  const t = useTheme();
  const add = useAddGroceryItem();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { name: '', quantity: '1', unit: 'pc' as Unit } });

  const onSubmit = handleSubmit(async ({ name, quantity, unit }) => {
    setSubmitError(null);
    try {
      await add.mutateAsync({
        listId,
        item: { name: name.trim(), key: normaliseKey(name), quantity: parseQuantity(quantity)!, unit },
      });
      reset({ name: '', quantity: '1', unit });
    } catch (e) {
      setSubmitError(errorMessage(e) ?? 'Could not add the item');
    }
  });

  return (
    <View
      style={{
        gap: t.spacing.md,
        padding: t.spacing.md,
        borderRadius: t.radius,
        borderWidth: t.hairline,
        borderColor: t.colors.rule,
        backgroundColor: t.colors.card,
      }}>
      <Controller
        control={control}
        name="name"
        render={({ field }) => (
          <TextField
            label="Item"
            placeholder="Lemons"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.name?.message}
            autoFocus
          />
        )}
      />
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
          />
        )}
      />
      <Controller
        control={control}
        name="unit"
        render={({ field }) => (
          <Select label="Unit" options={UNIT_OPTIONS} value={field.value} onChange={field.onChange} />
        )}
      />
      {submitError ? (
        <AppText tone="expired" accessibilityRole="alert">
          {submitError}
        </AppText>
      ) : null}
      <View style={{ flexDirection: 'row', gap: t.spacing.sm }}>
        <Button label="Add to list" onPress={onSubmit} loading={isSubmitting} />
        <Button label="Done" variant="quiet" onPress={onDone} disabled={isSubmitting} />
      </View>
    </View>
  );
}
