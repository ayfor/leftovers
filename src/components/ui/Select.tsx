import { View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

import { AppText } from './AppText';
import { Chip } from './Chip';

export interface SelectOption<T extends string> {
  value: T;
  label: string;
}

export interface SelectProps<T extends string> {
  label: string;
  options: readonly SelectOption<T>[];
  value: T | null;
  onChange: (value: T) => void;
  /** Error text under the choices. */
  error?: string;
  testID?: string;
}

/** Labelled single-choice row of chips (a wrapping segmented control). */
export function Select<T extends string>({ label, options, value, onChange, error, testID }: SelectProps<T>) {
  const t = useTheme();
  return (
    <View style={{ gap: t.spacing.xs }} testID={testID} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <AppText variant="label" tone="muted">
        {label}
      </AppText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: t.spacing.sm }}>
        {options.map((o) => (
          <Chip key={o.value} label={o.label} selected={o.value === value} onPress={() => onChange(o.value)} />
        ))}
      </View>
      {error ? (
        <AppText variant="small" tone="expired">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}
