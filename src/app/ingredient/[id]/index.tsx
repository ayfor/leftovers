import { Stack, useLocalSearchParams } from 'expo-router';

import { IngredientDetailScreen } from '@/features/ingredient-detail';

export default function IngredientDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <>
      {/* The ingredient name is the screen's highlighted title, so the header stays blank. */}
      <Stack.Screen options={{ title: '' }} />
      <IngredientDetailScreen id={id} />
    </>
  );
}
