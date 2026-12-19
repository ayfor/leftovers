import { Link } from 'expo-router';

import { AppText, Placeholder } from '@/components/ui';

// Owned by L2 (ingredient list).
export default function IngredientsScreen() {
  return (
    <Placeholder title="Ingredients" story="L2">
      <Link href="/ingredient/new">
        <AppText tone="accent">Add an ingredient</AppText>
      </Link>
    </Placeholder>
  );
}
