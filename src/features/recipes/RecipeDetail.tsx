import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  AppText,
  Button,
  Chip,
  EmptyState,
  ErrorState,
  Loading,
  Screen,
  ScreenTitle,
  SectionLabel,
  errorMessage,
} from '@/components/ui';
import { urgencyColor } from '@/constants/theme';
import { useCreateGroceryList, useIngredients, useRecipe } from '@/data';
import { buildGroceryList, wasteScore } from '@/domain';
import { useTheme } from '@/hooks/use-theme';
import { useToday } from '@/hooks/use-today';

import { formatAmount, lineStatuses, type LineStatus } from './model';

const LEADER = ' .'.repeat(80);

/** PostgREST "no row for .single()" and Postgres "not a uuid": the id names no recipe. */
function isNotFound(error: unknown): boolean {
  const code = typeof error === 'object' && error && 'code' in error ? error.code : null;
  return code === 'PGRST116' || code === '22P02';
}

export interface RecipeDetailProps {
  id: string | undefined;
  /** Injected for tests; defaults to now. */
  today?: Date;
}

/** One recipe: ingredient lines marked have / need against the pantry, steps, and a grocery action. */
export function RecipeDetail({ id, today: todayProp }: RecipeDetailProps) {
  const t = useTheme();
  const recipe = useRecipe(id);
  const pantry = useIngredients();
  const createList = useCreateGroceryList();
  const today = useToday(todayProp);
  const [notice, setNotice] = useState<string | null>(null);
  // Blocks a second tap before the mutation's pending state has re-rendered the button.
  const creating = useRef(false);

  const statuses = useMemo(
    () =>
      recipe.data
        ? lineStatuses(
            { recipe: recipe.data, waste: wasteScore(recipe.data, pantry.data ?? [], today) },
            pantry.data ?? [],
            today,
          )
        : [],
    [recipe.data, pantry.data, today],
  );

  if (recipe.isError && isNotFound(recipe.error)) {
    return (
      <Screen>
        <EmptyState
          title="Recipe not found"
          message="It may have been removed from the recipe book."
          action={{ label: 'Back to recipes', onPress: () => router.replace('/recipes') }}
        />
      </Screen>
    );
  }
  if (!id || recipe.isError) {
    return (
      <Screen>
        <ErrorState title="Could not load this recipe" error={recipe.error} onRetry={id ? () => recipe.refetch() : undefined} />
      </Screen>
    );
  }
  if (recipe.isPending) {
    return (
      <Screen>
        <Loading label="Loading recipe" />
      </Screen>
    );
  }

  const r = recipe.data;
  const required = statuses.filter((s) => !s.line.optional);
  const haveCount = required.filter((s) => s.state === 'have').length;

  const addToGrocery = () => {
    if (creating.current) return;
    setNotice(null);
    const items = buildGroceryList([r], pantry.data ?? [], today);
    if (items.length === 0) {
      setNotice('You already have everything this recipe needs.');
      return;
    }
    creating.current = true;
    createList.mutate(
      { title: r.title, items },
      {
        onSuccess: (list) => router.push({ pathname: '/grocery/[id]', params: { id: list.id } }),
        onSettled: () => {
          creating.current = false;
        },
      },
    );
  };

  return (
    <Screen>
      <ScreenTitle subtitle={`Serves ${r.serves} · ${r.minutes} min`}>{r.title}</ScreenTitle>
      {r.tags.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm }}>
          {r.tags.map((tag) => (
            <Chip key={tag} label={tag} />
          ))}
        </View>
      ) : null}

      <View>
        <SectionLabel right={pantry.isSuccess ? `Have ${haveCount} of ${required.length}` : undefined}>
          Ingredients
        </SectionLabel>
        {pantry.isError ? (
          <AppText variant="small" tone="expired" style={{ marginTop: t.spacing.sm }}>
            Could not load your pantry, so every line shows as needed.
          </AppText>
        ) : null}
        {statuses.map((s, i) => (
          <IngredientLine key={`${s.line.key}-${i}`} status={s} />
        ))}
      </View>

      <View style={{ gap: t.spacing.sm }}>
        <Button
          label="Add what I need to a grocery list"
          onPress={addToGrocery}
          loading={createList.isPending}
          disabled={pantry.isPending}
        />
        {notice ? (
          <AppText tone="fine" accessibilityLiveRegion="polite">
            {notice}
          </AppText>
        ) : null}
        {createList.isError ? (
          <AppText tone="expired" accessibilityRole="alert">
            {`Could not create the list: ${errorMessage(createList.error) ?? 'unknown error'}`}
          </AppText>
        ) : null}
      </View>

      <View style={{ gap: t.spacing.md }}>
        <SectionLabel>Method</SectionLabel>
        {r.steps.map((step, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: t.spacing.md }}>
            <AppText variant="heading" tone="accent" style={{ minWidth: 24 }}>
              {i + 1}
            </AppText>
            <AppText style={{ flex: 1, paddingTop: 4 }}>{step}</AppText>
          </View>
        ))}
      </View>
    </Screen>
  );
}

const STATE_WORD = { have: 'have', need: 'need', expired: 'need' } as const;

function IngredientLine({ status }: { status: LineStatus }) {
  const t = useTheme();
  const { line, state, pantryAmount, urgencyWord, urgency, shortBy } = status;
  const amount = formatAmount(line.quantity, line.unit);
  const word = STATE_WORD[state];
  const wordColor = state === 'have' ? t.colors.fine : t.colors.ink;

  let detail: string | null = null;
  if (state === 'have') detail = `You have ${pantryAmount}`;
  if (state === 'expired') detail = `Yours (${pantryAmount}) has expired`;
  const shortText = shortBy ? `${shortBy} short` : null;
  const extra = [shortText, line.optional ? 'optional' : null].filter(Boolean).join(' · ');
  const label = [line.name, amount, word, detail, urgencyWord, shortText, line.optional ? 'optional' : null]
    .filter(Boolean)
    .join(', ');

  return (
    <View
      accessible
      accessibilityLabel={label}
      style={{
        paddingVertical: t.spacing.sm,
        minHeight: t.minTouch,
        justifyContent: 'center',
        borderBottomWidth: t.hairline,
        borderBottomColor: t.colors.rule,
      }}>
      <View style={styles.line}>
        <AppText variant="itemName" numberOfLines={1} style={styles.name}>
          {line.name}
        </AppText>
        <View style={styles.leader}>
          <Text numberOfLines={1} ellipsizeMode="clip" style={[t.type.small, { color: t.colors.muted }]}>
            {LEADER}
          </Text>
        </View>
        <AppText variant="body">{amount}</AppText>
        <AppText variant="label" style={{ color: wordColor, marginLeft: t.spacing.sm, minWidth: 36, textAlign: 'right' }}>
          {word}
        </AppText>
      </View>
      {detail || extra ? (
        <AppText variant="small" tone={state === 'expired' ? 'expired' : 'muted'}>
          {detail}
          {detail && urgencyWord && state === 'have' ? (
            <Text style={{ color: urgencyColor(t.colors, urgency), fontWeight: '600' }}>{` · ${urgencyWord}`}</Text>
          ) : null}
          {detail && extra ? ' · ' : ''}
          {extra}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'baseline' },
  name: { flexShrink: 1, maxWidth: '60%' },
  leader: { flex: 1, overflow: 'hidden', marginHorizontal: 6, minWidth: 16 },
});
