import { useId } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

import { AppText } from './AppText';

export interface TextFieldProps extends Omit<TextInputProps, 'style' | 'placeholderTextColor'> {
  label: string;
  /** Error message; turns the border and message expired-red. */
  error?: string;
  hint?: string;
}

/** Labelled text input with hint and error text. */
export function TextField({ label, error, hint, ...input }: TextFieldProps) {
  const t = useTheme();
  const id = useId();
  return (
    <View style={{ gap: t.spacing.xs }}>
      <AppText variant="label" tone="muted" nativeID={id}>
        {label}
      </AppText>
      <TextInput
        accessibilityLabel={label}
        accessibilityLabelledBy={id}
        placeholderTextColor={t.colors.muted}
        {...input}
        style={[
          t.type.body,
          {
            color: t.colors.ink,
            backgroundColor: t.colors.card,
            minHeight: t.minTouch,
            paddingHorizontal: t.spacing.md,
            paddingVertical: t.spacing.sm,
            borderRadius: t.radius,
            borderWidth: t.hairline,
            borderColor: error ? t.colors.expired : t.colors.rule,
          },
        ]}
      />
      {error ? (
        <AppText variant="small" tone="expired" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="small" tone="muted">
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}
