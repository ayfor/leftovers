import { Link } from 'expo-router';

import { AppText, Placeholder } from '@/components/ui';

// Owned by L4 (pantry dashboard).
export default function PantryScreen() {
  return (
    <Placeholder
      title="Pantry"
      story="L4"
      right={
        <Link href="/settings" accessibilityLabel="Settings">
          <AppText tone="muted">Settings</AppText>
        </Link>
      }
    />
  );
}
