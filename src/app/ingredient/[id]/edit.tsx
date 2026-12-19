import { Stack, useLocalSearchParams } from 'expo-router';

import { EditIngredientScreen } from '@/features/ingredient-form';

export default function EditIngredientRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <>
      {/* The screen's own highlighted title replaces the header title. */}
      <Stack.Screen options={{ title: '' }} />
      <EditIngredientScreen id={id} />
    </>
  );
}
