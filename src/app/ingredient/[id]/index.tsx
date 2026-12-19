import { useLocalSearchParams } from 'expo-router';

import { AppText, Placeholder } from '@/components/ui';

// Owned by L3 (ingredient detail).
export default function IngredientDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <Placeholder title="Ingredient" story="L3">
      <AppText tone="muted">id: {id}</AppText>
    </Placeholder>
  );
}
