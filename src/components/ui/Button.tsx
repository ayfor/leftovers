import { ActivityIndicator, Pressable, type ViewStyle } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

import { AppText } from './AppText';

export type ButtonVariant = 'primary' | 'quiet' | 'danger';

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  /** Shows a spinner and blocks presses. */
  loading?: boolean;
  accessibilityLabel?: string;
  style?: ViewStyle;
  testID?: string;
}

/** primary: accent fill. quiet: hairline outline. danger: expired-red outline and text. */
export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  accessibilityLabel,
  style,
  testID,
}: ButtonProps) {
  const t = useTheme();
  const inactive = disabled || loading;
  const fg = variant === 'primary' ? t.colors.onAccent : variant === 'danger' ? t.colors.expired : t.colors.ink;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      testID={testID}
      style={({ pressed }) => [
        {
          minHeight: t.minTouch,
          paddingHorizontal: t.spacing.lg,
          borderRadius: t.radius,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: t.spacing.sm,
          backgroundColor: variant === 'primary' ? t.colors.accent : 'transparent',
          borderWidth: variant === 'primary' ? 0 : t.hairline,
          borderColor: variant === 'danger' ? t.colors.expired : t.colors.rule,
          opacity: inactive ? 0.5 : pressed ? 0.7 : 1,
        },
        style,
      ]}>
      {loading ? <ActivityIndicator color={fg} size="small" /> : null}
      <AppText variant="bodyStrong" style={{ color: fg }}>
        {label}
      </AppText>
    </Pressable>
  );
}
