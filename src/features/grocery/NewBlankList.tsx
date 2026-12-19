import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';
import { z } from 'zod';

import { AppText, Button, SectionLabel, TextField, errorMessage } from '@/components/ui';
import { useCreateGroceryList } from '@/data';
import { useTheme } from '@/hooks/use-theme';

const schema = z.object({
  title: z.string().trim().min(1, 'Give the list a name').max(80, 'Keep it under 80 characters'),
});
type Values = z.infer<typeof schema>;

/** Creates an empty list with a title. */
export function NewBlankList({ onCreated, onCancel }: { onCreated: (id: string) => void; onCancel: () => void }) {
  const t = useTheme();
  const create = useCreateGroceryList();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { title: '' } });

  const onSubmit = handleSubmit(async ({ title }) => {
    setSubmitError(null);
    try {
      const list = await create.mutateAsync({ title });
      onCreated(list.id);
    } catch (e) {
      setSubmitError(errorMessage(e) ?? 'Could not create the list');
    }
  });

  return (
    <View style={{ gap: t.spacing.md }}>
      <SectionLabel>New blank list</SectionLabel>
      <Controller
        control={control}
        name="title"
        render={({ field }) => (
          <TextField
            label="List title"
            placeholder="Saturday market"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            onSubmitEditing={() => onSubmit()}
            returnKeyType="done"
            error={errors.title?.message}
            autoFocus
          />
        )}
      />
      {submitError ? (
        <AppText tone="expired" accessibilityRole="alert">
          {submitError}
        </AppText>
      ) : null}
      <View style={{ flexDirection: 'row', gap: t.spacing.sm }}>
        <Button label="Create list" onPress={onSubmit} loading={isSubmitting} />
        <Button label="Cancel" variant="quiet" onPress={onCancel} disabled={isSubmitting} />
      </View>
    </View>
  );
}
