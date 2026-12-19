import { useLocalSearchParams } from 'expo-router';

import { EditIngredientScreen } from '@/features/ingredient-form';

export default function EditIngredientRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EditIngredientScreen id={id} />;
}
