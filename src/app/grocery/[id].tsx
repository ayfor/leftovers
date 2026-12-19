import { router, useLocalSearchParams } from 'expo-router';

import { GroceryListDetail } from '@/features/grocery';

// Owned by L6 (grocery lists). Route kept stable: Recipes (L5) navigates here after creating a list.
export default function GroceryListScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <GroceryListDetail
      id={id}
      onExit={() => (router.canGoBack() ? router.back() : router.replace('/grocery'))}
    />
  );
}
