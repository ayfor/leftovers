import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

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
  TextField,
} from '@/components/ui';
import { useIngredients, useRecipes } from '@/data';
import { useTheme } from '@/hooks/use-theme';
import { useToday } from '@/hooks/use-today';

import { filterRecipes, popularTags, suggestRecipes, type RecipeSuggestion } from './model';
import { RecipeRow } from './RecipeRow';

export interface RecipesScreenProps {
  /** Injected for tests; defaults to now. */
  today?: Date;
}

/** Recipes ranked by how well they use up the pantry, split into at-risk and everything else. */
export function RecipesScreen({ today: todayProp }: RecipesScreenProps) {
  const t = useTheme();
  const recipes = useRecipes();
  const pantry = useIngredients();
  const today = useToday(todayProp);
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState<string | null>(null);

  const tags = useMemo(() => popularTags(recipes.data ?? []), [recipes.data]);
  const pantryItems = pantry.data;
  const suggestions = useMemo(
    () => suggestRecipes(filterRecipes(recipes.data ?? [], query, tag), pantryItems ?? [], today),
    [recipes.data, pantryItems, query, tag, today],
  );

  const open = (id: string) => router.push({ pathname: '/recipe/[id]', params: { id } });
  const renderRows = (rows: RecipeSuggestion[]) =>
    rows.map((s) => <RecipeRow key={s.recipe.id} suggestion={s} onPress={() => open(s.recipe.id)} />);

  let body: React.ReactNode;
  if (recipes.isPending) {
    body = <Loading label="Loading recipes" />;
  } else if (recipes.isError) {
    body = <ErrorState title="Could not load recipes" error={recipes.error} onRetry={() => recipes.refetch()} />;
  } else if (recipes.data.length === 0) {
    body = <EmptyState title="No recipes yet" message="The recipe book is empty. Check back after the next update." />;
  } else {
    const total = suggestions.atRisk.length + suggestions.everythingElse.length;
    body = (
      <>
        <TextField
          label="Search recipes"
          value={query}
          onChangeText={setQuery}
          placeholder="Soup, pasta, fried rice"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="while-editing"
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: t.spacing.sm }}>
          <Chip label="All" selected={tag === null} onPress={() => setTag(null)} accessibilityLabel="All tags" />
          {tags.map((name) => (
            <Chip
              key={name}
              label={name}
              selected={tag === name}
              onPress={() => setTag(tag === name ? null : name)}
              accessibilityLabel={`Tag ${name}`}
            />
          ))}
        </ScrollView>

        {pantry.isError ? (
          <View style={{ gap: t.spacing.xs }}>
            <AppText tone="expired" accessibilityRole="alert">
              Could not load your pantry, so recipes are not matched to it.
            </AppText>
            <Button label="Try again" variant="quiet" onPress={() => pantry.refetch()} />
          </View>
        ) : pantryItems && pantryItems.length === 0 ? (
          <View style={{ gap: t.spacing.sm }}>
            <AppText tone="muted">
              Your pantry is empty. Add what you have and recipes that use it up rise to the top.
            </AppText>
            <Button label="Add an ingredient" variant="quiet" onPress={() => router.push('/ingredient/new')} />
          </View>
        ) : pantry.isPending ? (
          <AppText variant="small" tone="muted">
            Matching against your pantry…
          </AppText>
        ) : null}

        {total === 0 ? (
          <EmptyState
            title="No recipes match"
            message="Try another word or clear the tag."
            action={{
              label: 'Clear search',
              onPress: () => {
                setQuery('');
                setTag(null);
              },
            }}
          />
        ) : null}

        {suggestions.atRisk.length > 0 ? (
          <View>
            <SectionLabel right={suggestions.atRisk.length}>{"Uses what's at risk"}</SectionLabel>
            {renderRows(suggestions.atRisk)}
          </View>
        ) : null}
        {suggestions.everythingElse.length > 0 ? (
          <View>
            <SectionLabel right={suggestions.everythingElse.length}>
              {suggestions.atRisk.length > 0 ? 'Everything else' : 'All recipes'}
            </SectionLabel>
            {renderRows(suggestions.everythingElse)}
          </View>
        ) : null}
      </>
    );
  }

  return (
    <Screen>
      <ScreenTitle subtitle="Ranked by what needs using up first">Recipes</ScreenTitle>
      {body}
    </Screen>
  );
}
