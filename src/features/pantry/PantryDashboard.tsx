import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, View } from 'react-native';

import {
  AppText,
  Button,
  EmptyState,
  ErrorState,
  Loading,
  MenuRow,
  Screen,
  ScreenTitle,
  SectionLabel,
} from '@/components/ui';
import { useIngredients, useRecipes, type Ingredient } from '@/data';
import { urgencyLabel, type AtRiskItem } from '@/domain';
import { formatQuantity } from '@/features/ingredient-list/logic';
import { useTheme } from '@/hooks/use-theme';
import { useToday } from '@/hooks/use-today';

import { buildDashboard, cookFirst, countsLine, describeReasons, summaryLine, type CookFirst } from './dashboard';

export interface PantryDashboardProps {
  /** Fixed date for tests. Defaults to now. */
  today?: Date;
}

/** L4: the home tab. What is at risk, why, and what to cook first. */
export function PantryDashboard({ today: todayProp }: PantryDashboardProps) {
  const t = useTheme();
  const router = useRouter();
  const today = useToday(todayProp);
  const ingredients = useIngredients();
  const recipes = useRecipes();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([ingredients.refetch(), recipes.refetch()]);
    } finally {
      setRefreshing(false);
    }
  };
  const addNew = () => router.push('/ingredient/new');
  const openItem = (id: string) => router.push({ pathname: '/ingredient/[id]', params: { id } });

  const settings = (
    <Link href="/settings" asChild>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel="Settings"
        hitSlop={8}
        style={({ pressed }) => ({
          minHeight: t.minTouch,
          justifyContent: 'center',
          paddingHorizontal: t.spacing.sm,
          opacity: pressed ? 0.6 : 1,
        })}>
        <AppText tone="muted">Settings</AppText>
      </Pressable>
    </Link>
  );

  const data = ingredients.data ?? [];
  const board = buildDashboard(data, today);
  const top: CookFirst<NonNullable<typeof recipes.data>[number]> | null = recipes.data
    ? cookFirst(recipes.data, data, board.atRisk, today)
    : null;

  let body: React.ReactNode;
  if (ingredients.isPending) {
    body = <Loading label="Loading your pantry" />;
  } else if (ingredients.isError) {
    body = (
      <ErrorState
        title="Couldn't load your pantry"
        error={ingredients.error}
        onRetry={() => void ingredients.refetch()}
      />
    );
  } else if (data.length === 0) {
    body = (
      <EmptyState
        title="Your pantry is empty"
        message="Add what is in your fridge and cupboards, and Leftovers will tell you what to use first."
        action={{ label: 'Add your first ingredient', onPress: addNew }}
      />
    );
  } else {
    body = (
      <>
        <AppText variant="small" tone="muted" testID="pantry-counts">
          {countsLine(board.counts)}
        </AppText>
        {top ? (
          <CookFirstCard
            title={top.recipe.title}
            minutes={top.recipe.minutes}
            uses={top.uses}
            onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: top.recipe.id } })}
          />
        ) : null}
        {board.sections.length === 0 ? (
          <View style={{ gap: t.spacing.sm }}>
            <SectionLabel>All clear</SectionLabel>
            <AppText tone="muted">
              Nothing is close to its date, and nothing has been sitting forgotten. Enjoy it.
            </AppText>
          </View>
        ) : (
          board.sections.map((section) => (
            <View key={section.key} style={{ gap: t.spacing.xs }}>
              <SectionLabel right={String(section.entries.length)}>{section.title}</SectionLabel>
              {section.entries.map((entry) => (
                <AtRiskRow key={entry.item.id} entry={entry} today={today} onPress={() => openItem(entry.item.id)} />
              ))}
            </View>
          ))
        )}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm }}>
          <Button label="Add ingredient" onPress={addNew} />
          <Button label="See all ingredients" variant="quiet" onPress={() => router.push('/ingredients')} />
        </View>
      </>
    );
  }

  return (
    <Screen
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={t.colors.accent} />}>
      <ScreenTitle
        right={settings}
        subtitle={ingredients.isSuccess && data.length > 0 ? summaryLine(board.counts) : undefined}>
        Pantry
      </ScreenTitle>
      {body}
    </Screen>
  );
}

function AtRiskRow({ entry, today, onPress }: { entry: AtRiskItem<Ingredient>; today: Date; onPress: () => void }) {
  const { item } = entry;
  return (
    <MenuRow
      name={item.name}
      value={formatQuantity(item.quantity_remaining, item.unit)}
      urgencyWord={urgencyLabel(item, today)}
      urgency={entry.urgency}
      detail={describeReasons(entry, today)}
      onPress={onPress}
    />
  );
}

function CookFirstCard({
  title,
  minutes,
  uses,
  onPress,
}: {
  title: string;
  minutes: number;
  uses: string[];
  onPress: () => void;
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Cook this first: ${title}. Uses ${uses.join(', ')}. ${minutes} minutes.`}
      style={({ pressed }) => ({
        backgroundColor: t.colors.card,
        borderWidth: t.hairline,
        borderColor: t.colors.rule,
        borderLeftWidth: 4,
        borderLeftColor: t.colors.accent,
        borderRadius: t.radius,
        padding: t.spacing.lg,
        gap: t.spacing.xs,
        minHeight: t.minTouch,
        opacity: pressed ? 0.7 : 1,
      })}>
      <AppText variant="label" tone="accent">
        Cook this first
      </AppText>
      <AppText variant="heading">{title}</AppText>
      <AppText variant="small" tone="muted">
        {`Uses ${uses.join(', ')} · ${minutes} min`}
      </AppText>
    </Pressable>
  );
}
