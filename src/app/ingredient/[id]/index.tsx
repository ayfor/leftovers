import { useLocalSearchParams } from 'expo-router';

import { IngredientDetailScreen } from '@/features/ingredient-detail';

export default function IngredientDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <IngredientDetailScreen id={id} />;
}
