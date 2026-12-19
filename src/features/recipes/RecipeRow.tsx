import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppText } from '@/components/ui';
import { urgencyColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import type { RecipeSuggestion } from './model';

const LEADER = ' .'.repeat(80);

export interface RecipeRowProps {
  suggestion: RecipeSuggestion;
  onPress: () => void;
}

/** A menu line for a recipe: title, leader, minutes; then what it uses up and have / need. */
export function RecipeRow({ suggestion, onPress }: RecipeRowProps) {
  const t = useTheme();
  const { recipe, usesUp, haveCount, requiredCount } = suggestion;
  const haveText = `Have ${haveCount} of ${requiredCount} ingredients`;
  const usesText = usesUp.map((u) => [u.name.toLowerCase(), u.word].filter(Boolean).join(' ')).join(', ');
  const label = [recipe.title, `${recipe.minutes} min`, usesText && `uses your ${usesText}`, haveText]
    .filter(Boolean)
    .join(', ');

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        { paddingVertical: t.spacing.sm, minHeight: t.minTouch, justifyContent: 'center', gap: 2 },
        pressed && { opacity: 0.6 },
      ]}>
      <View style={styles.line}>
        <AppText variant="itemName" numberOfLines={2} style={styles.name}>
          {recipe.title}
        </AppText>
        <View style={styles.leader} importantForAccessibility="no" accessibilityElementsHidden>
          <Text numberOfLines={1} ellipsizeMode="clip" style={[t.type.small, { color: t.colors.muted }]}>
            {LEADER}
          </Text>
        </View>
        <AppText variant="body">{recipe.minutes} min</AppText>
      </View>
      {usesUp.length > 0 ? (
        <AppText variant="small" numberOfLines={2}>
          Uses your{' '}
          {usesUp.map((u, i) => (
            <Text key={`${u.name}-${i}`}>
              {i > 0 ? ', ' : ''}
              {u.name.toLowerCase()}
              {u.word ? ', ' : ''}
              {u.word ? (
                <Text style={{ color: urgencyColor(t.colors, u.urgency), fontWeight: '600' }}>{u.word}</Text>
              ) : null}
            </Text>
          ))}
        </AppText>
      ) : null}
      <AppText variant="small" tone="muted">
        {haveText}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'baseline' },
  name: { flexShrink: 1, maxWidth: '75%' },
  leader: { flex: 1, overflow: 'hidden', marginHorizontal: 6, minWidth: 16 },
});
