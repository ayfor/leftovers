import { router } from 'expo-router';

import { GroceryHome } from '@/features/grocery';

// Owned by L6 (grocery lists).
export default function GroceryScreen() {
  return <GroceryHome onOpenList={(id) => router.push({ pathname: '/grocery/[id]', params: { id } })} />;
}
