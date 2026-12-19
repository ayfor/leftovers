import { useLocalSearchParams } from 'expo-router';

import { AppText, Placeholder } from '@/components/ui';

// Owned by L5 (recipes).
export default function RecipeDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <Placeholder title="Recipe" story="L5">
      <AppText tone="muted">id: {id}</AppText>
    </Placeholder>
  );
}
