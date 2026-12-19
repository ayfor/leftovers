import { ActivityIndicator, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

import { AppText } from './AppText';
import { Button } from './Button';

export interface EmptyStateProps {
  title: string;
  message?: string;
  action?: { label: string; onPress: () => void };
}

/** Centred, quiet empty message with an optional call to action. */
export function EmptyState({ title, message, action }: EmptyStateProps) {
  const t = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: t.spacing.sm, paddingVertical: t.spacing.xxl }}>
      <AppText variant="heading" style={{ textAlign: 'center' }}>
        {title}
      </AppText>
      {message ? (
        <AppText tone="muted" style={{ textAlign: 'center' }}>
          {message}
        </AppText>
      ) : null}
      {action ? <Button label={action.label} onPress={action.onPress} style={{ marginTop: t.spacing.sm }} /> : null}
    </View>
  );
}

export interface ErrorStateProps {
  title?: string;
  /** Any thrown value; its message is shown when it has one. */
  error?: unknown;
  onRetry?: () => void;
}

export function errorMessage(error: unknown): string | null {
  if (!error) return null;
  if (error instanceof Error) return error.message;
  if (typeof error === 'object' && 'message' in error && typeof error.message === 'string') return error.message;
  return String(error);
}

/** Error message with an optional retry. */
export function ErrorState({ title = 'Something went wrong', error, onRetry }: ErrorStateProps) {
  const t = useTheme();
  const message = errorMessage(error);
  return (
    <View
      accessibilityRole="alert"
      style={{ alignItems: 'center', gap: t.spacing.sm, paddingVertical: t.spacing.xxl }}>
      <AppText variant="heading" tone="expired" style={{ textAlign: 'center' }}>
        {title}
      </AppText>
      {message ? (
        <AppText tone="muted" style={{ textAlign: 'center' }}>
          {message}
        </AppText>
      ) : null}
      {onRetry ? <Button label="Try again" variant="quiet" onPress={onRetry} /> : null}
    </View>
  );
}

/** Centred spinner with an optional label. */
export function Loading({ label = 'Loading' }: { label?: string }) {
  const t = useTheme();
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      style={{ alignItems: 'center', gap: t.spacing.sm, paddingVertical: t.spacing.xxl }}>
      <ActivityIndicator color={t.colors.accent} />
      <AppText variant="small" tone="muted">
        {label}
      </AppText>
    </View>
  );
}
