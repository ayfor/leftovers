import { useLocalSearchParams } from 'expo-router';

import { RecipeDetail } from '@/features/recipes/RecipeDetail';

export default function RecipeDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <RecipeDetail id={id} />;
}
