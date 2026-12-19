import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText, Button, ErrorState, Loading, SectionLabel, TextField, errorMessage } from '@/components/ui';
import { useCreateGroceryList, useIngredients, useRecipes } from '@/data';
import { useTheme } from '@/hooks/use-theme';

import { filterRecipes, formatQuantity, previewFromRecipes, titleForRecipes } from './logic';
import { Checkbox, ItemLine } from './parts';

export interface RecipeBuilderProps {
  onCreated: (id: string) => void;
  onCancel: () => void;
  /** Injected for tests; defaults to now. */
  today?: Date;
}

/**
 * Pick recipes, preview what to buy after subtracting the pantry (and what the pantry already
 * covers), then create the list.
 */
export function RecipeBuilder({ onCreated, onCancel, today }: RecipeBuilderProps) {
  const t = useTheme();
  const recipes = useRecipes();
  const pantry = useIngredients();
  const create = useCreateGroceryList();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [title, setTitle] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [now] = useState(() => today ?? new Date());

  const chosen = useMemo(
    () => (recipes.data ?? []).filter((r) => selected.includes(r.id)),
    [recipes.data, selected],
  );
  const preview = useMemo(
    () => previewFromRecipes(chosen, pantry.data ?? [], now),
    [chosen, pantry.data, now],
  );
  const autoTitle = titleForRecipes(chosen.map((r) => r.title));
  const effectiveTitle = (title ?? autoTitle).trim();

  if (recipes.isPending || pantry.isPending) return <Loading label="Loading recipes and pantry" />;
  if (recipes.isError || pantry.isError) {
    return (
      <View style={{ gap: t.spacing.md }}>
        <ErrorState
          title={recipes.isError ? 'Could not load recipes' : 'Could not read your pantry'}
          error={recipes.error ?? pantry.error}
          onRetry={() => {
            if (recipes.isError) recipes.refetch();
            if (pantry.isError) pantry.refetch();
          }}
        />
        <Button label="Cancel" variant="quiet" onPress={onCancel} />
      </View>
    );
  }

  const visible = filterRecipes(recipes.data, query);
  const toggle = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const onCreate = async () => {
    setSubmitError(null);
    try {
      const list = await create.mutateAsync({ title: effectiveTitle, items: preview.toBuy });
      onCreated(list.id);
    } catch (e) {
      setSubmitError(errorMessage(e) ?? 'Could not create the list');
    }
  };

  const nothingToBuy = chosen.length > 0 && preview.toBuy.length === 0;
  const skipped = preview.covered.length;

  return (
    <View style={{ gap: t.spacing.lg }}>
      <View style={{ gap: t.spacing.sm }}>
        <SectionLabel right={selected.length ? `${selected.length} picked` : undefined}>Pick recipes</SectionLabel>
        {recipes.data.length === 0 ? (
          <AppText tone="muted">No recipes yet. Start a blank list instead.</AppText>
        ) : (
          <>
            <TextField
              label="Search recipes"
              placeholder="Soup, rice, eggs…"
              value={query}
              onChangeText={setQuery}
              autoCapitalize="none"
              returnKeyType="search"
            />
            {visible.length === 0 ? <AppText tone="muted">No recipes match “{query.trim()}”.</AppText> : null}
            {visible.map((r) => {
              const on = selected.includes(r.id);
              return (
                <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Checkbox checked={on} onPress={() => toggle(r.id)} label={r.title} />
                  <Pressable
                    onPress={() => toggle(r.id)}
                    accessibilityElementsHidden
                    importantForAccessibility="no"
                    style={{ flex: 1, minHeight: t.minTouch, justifyContent: 'center' }}>
                    <AppText variant="itemName" numberOfLines={1}>
                      {r.title}
                    </AppText>
                    <AppText variant="small" tone="muted">
                      {`${r.minutes} min · ${r.lines.length} ingredients`}
                    </AppText>
                  </Pressable>
                </View>
              );
            })}
          </>
        )}
      </View>

      {chosen.length > 0 ? (
        <View style={{ gap: t.spacing.sm }} testID="grocery-preview">
          <SectionLabel right={String(preview.toBuy.length)}>To buy</SectionLabel>
          {nothingToBuy ? (
            <AppText tone="muted">Your pantry already covers every line. Nothing to buy.</AppText>
          ) : (
            preview.toBuy.map((l) => (
              <ItemLine
                key={`${l.key}|${l.unit}`}
                name={l.name}
                value={formatQuantity(l.quantity, l.unit)}
                note={l.have_quantity > 0 ? `have ${formatQuantity(l.have_quantity, l.unit)}` : null}
              />
            ))
          )}
          {skipped > 0 ? (
            <View style={{ gap: t.spacing.xs, marginTop: t.spacing.sm }}>
              <AppText variant="bodyStrong" tone="fine">
                {`Skipped ${skipped} ${skipped === 1 ? 'item' : 'items'}: you already have ${skipped === 1 ? 'it' : 'them'}`}
              </AppText>
              <AppText variant="small" tone="muted">
                {preview.covered.map((c) => `${c.name} (${formatQuantity(c.quantity, c.unit)})`).join(', ')}
              </AppText>
            </View>
          ) : null}
        </View>
      ) : null}

      {chosen.length > 0 && !nothingToBuy ? (
        <TextField
          label="List title"
          value={title ?? autoTitle}
          onChangeText={setTitle}
          error={effectiveTitle ? undefined : 'Give the list a name'}
        />
      ) : null}

      {submitError ? (
        <AppText tone="expired" accessibilityRole="alert">
          {submitError}
        </AppText>
      ) : null}
      <View style={{ flexDirection: 'row', gap: t.spacing.sm, flexWrap: 'wrap' }}>
        <Button
          label={preview.toBuy.length ? `Create list (${preview.toBuy.length})` : 'Create list'}
          onPress={onCreate}
          disabled={chosen.length === 0 || nothingToBuy || !effectiveTitle}
          loading={create.isPending}
        />
        <Button label="Cancel" variant="quiet" onPress={onCancel} disabled={create.isPending} />
      </View>
    </View>
  );
}
