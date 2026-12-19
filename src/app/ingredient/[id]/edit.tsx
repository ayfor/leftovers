import { useLocalSearchParams } from 'expo-router';

import { AppText, Placeholder } from '@/components/ui';

// Owned by L1 (add and edit an ingredient).
export default function EditIngredientScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <Placeholder title="Edit ingredient" story="L1">
      <AppText tone="muted">id: {id}</AppText>
    </Placeholder>
  );
}
