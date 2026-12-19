import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, RefreshControl, ScrollView, View } from 'react-native';

import {
  AppText,
  Button,
  Chip,
  EmptyState,
  ErrorState,
  Loading,
  MenuRow,
  Screen,
  ScreenTitle,
  TextField,
} from '@/components/ui';
import { useIngredients, type Ingredient } from '@/data';
import { CATEGORIES, INGREDIENT_STATES, isPartlyUsed, urgency, urgencyLabel, type Category, type IngredientState } from '@/domain';
import { useTheme } from '@/hooks/use-theme';
import { useToday } from '@/hooks/use-today';

import {
  capitalise,
  filterIngredients,
  formatQuantity,
  hasFilters,
  NO_FILTERS,
  sortByExpiry,
  sortByFinished,
  type ListFilters,
  type ListView,
} from './logic';

export interface IngredientListProps {
  /** Fixed date for tests. Defaults to now. */
  today?: Date;
}

/** L2: every ingredient as a menu line, soonest expiry first, with search and filters. */
export function IngredientList({ today: todayProp }: IngredientListProps) {
  const t = useTheme();
  const router = useRouter();
  const today = useToday(todayProp);
  const [view, setView] = useState<ListView>('active');
  const [filters, setFilters] = useState<ListFilters>(NO_FILTERS);
  const [refreshing, setRefreshing] = useState(false);
  const query = useIngredients({ status: view === 'active' ? 'active' : 'all' });

  const all = query.data ?? [];
  const inView = view === 'active' ? sortByExpiry(all) : sortByFinished(all.filter((i) => i.status !== 'active'));
  const rows = filterIngredients(inView, filters);
  const filtered = hasFilters(filters);

  const addNew = () => router.push('/ingredient/new');
  const open = (id: string) => router.push({ pathname: '/ingredient/[id]', params: { id } });
  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await query.refetch();
    } finally {
      setRefreshing(false);
    }
  };
  const setCategory = (category: Category | null) => setFilters((f) => ({ ...f, category }));
  const setState = (state: IngredientState | null) => setFilters((f) => ({ ...f, state }));

  const header = (
    <View style={{ gap: t.spacing.md, paddingBottom: t.spacing.sm }}>
      <ScreenTitle
        subtitle={view === 'active' ? 'Soonest to expire first' : 'Used up and thrown away'}
        right={<Button label="Add" onPress={addNew} accessibilityLabel="Add an ingredient" />}>
        Ingredients
      </ScreenTitle>
      <TextField
        label="Search"
        placeholder="Search by name"
        value={filters.query}
        onChangeText={(text) => setFilters((f) => ({ ...f, query: text }))}
        autoCapitalize="none"
        autoCorrect={false}
        clearButtonMode="while-editing"
        returnKeyType="search"
      />
      <ChipRow label="Show">
        <Chip label="In the pantry" selected={view === 'active'} onPress={() => setView('active')} />
        <Chip label="Finished" selected={view === 'finished'} onPress={() => setView('finished')} />
      </ChipRow>
      <ChipRow label="Category">
        <Chip label="All" accessibilityLabel="All categories" selected={filters.category === null} onPress={() => setCategory(null)} />
        {CATEGORIES.map((c) => (
          <Chip key={c} label={capitalise(c)} selected={filters.category === c} onPress={() => setCategory(c)} />
        ))}
      </ChipRow>
      <ChipRow label="State">
        <Chip label="All" accessibilityLabel="All states" selected={filters.state === null} onPress={() => setState(null)} />
        {INGREDIENT_STATES.map((s) => (
          <Chip key={s} label={capitalise(s)} selected={filters.state === s} onPress={() => setState(s)} />
        ))}
      </ChipRow>
    </View>
  );

  let empty: React.ReactElement;
  if (query.isPending) empty = <Loading label="Loading ingredients" />;
  else if (query.isError) empty = <ErrorState title="Couldn't load ingredients" error={query.error} onRetry={() => void query.refetch()} />;
  else if (filtered)
    empty = (
      <EmptyState
        title="No matches"
        message="Try another search or clear the filters."
        action={{ label: 'Clear filters', onPress: () => setFilters(NO_FILTERS) }}
      />
    );
  else if (view === 'finished')
    empty = <EmptyState title="Nothing finished yet" message="Items you use up or throw away show here." />;
  else
    empty = (
      <EmptyState
        title="Nothing in the pantry yet"
        message="Add what is in your fridge and cupboards, and Leftovers will tell you what to use first."
        action={{ label: 'Add your first ingredient', onPress: addNew }}
      />
    );

  return (
    <Screen scroll={false} padded={false}>
      <FlatList
        data={query.isSuccess ? rows : []}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: t.spacing.lg, paddingBottom: t.spacing.xxl }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={t.colors.accent} />}
        renderItem={({ item }) => <IngredientRow item={item} today={today} onPress={() => open(item.id)} />}
        ItemSeparatorComponent={() => <View style={{ height: t.hairline, backgroundColor: t.colors.rule }} />}
      />
    </Screen>
  );
}

function ChipRow({ label, children }: { label: string; children: React.ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ gap: t.spacing.xs }}>
      <AppText variant="label" tone="muted">
        {label}
      </AppText>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityLabel={`${label} filter`}
        contentContainerStyle={{ gap: t.spacing.sm }}>
        {children}
      </ScrollView>
    </View>
  );
}

export function IngredientRow({ item, today, onPress }: { item: Ingredient; today: Date; onPress: () => void }) {
  const details = [capitalise(item.category), item.state];
  if (item.status !== 'active') {
    return (
      <MenuRow
        name={item.name}
        value={formatQuantity(item.quantity, item.unit)}
        urgencyWord={item.status}
        urgency={item.status === 'wasted' ? 'expired' : 'fine'}
        detail={details.join(' · ')}
        onPress={onPress}
      />
    );
  }
  if (isPartlyUsed(item)) details.push(`${formatQuantity(item.quantity_remaining, item.unit)} of ${formatQuantity(item.quantity, item.unit)} left`);
  if (!item.expiry_date) details.push('no date');
  return (
    <MenuRow
      name={item.name}
      value={formatQuantity(item.quantity_remaining, item.unit)}
      urgencyWord={urgencyLabel(item, today)}
      urgency={urgency(item, today)}
      detail={details.join(' · ')}
      onPress={onPress}
    />
  );
}
