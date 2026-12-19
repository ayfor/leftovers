import { Stack } from 'expo-router';

import { NewIngredientScreen } from '@/features/ingredient-form';

export default function NewIngredientRoute() {
  return (
    <>
      {/* The screen's own highlighted title replaces the header title. */}
      <Stack.Screen options={{ title: '' }} />
      <NewIngredientScreen />
    </>
  );
}
