import { Button, Placeholder } from '@/components/ui';
import { useAuth } from '@/data';

// Owned by L7 (notifications and settings). Sign out lives here from L0 so the guard is testable.
export default function SettingsScreen() {
  const { signOut } = useAuth();
  return (
    <Placeholder title="Settings" story="L7">
      <Button label="Sign out" variant="danger" onPress={() => void signOut()} />
    </Placeholder>
  );
}
