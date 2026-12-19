import { useLocalSearchParams } from 'expo-router';

import { AppText, Placeholder } from '@/components/ui';

// Owned by L6 (grocery lists).
export default function GroceryListScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <Placeholder title="Grocery list" story="L6">
      <AppText tone="muted">id: {id}</AppText>
    </Placeholder>
  );
}
