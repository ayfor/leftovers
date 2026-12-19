import { useState } from 'react';
import { View } from 'react-native';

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
import { useGroceryLists, type GroceryListWithItems } from '@/data';
import { useTheme } from '@/hooks/use-theme';

import { listProgress, partitionLists, progressLabel } from './logic';
import { NewBlankList } from './NewBlankList';
import { RecipeBuilder } from './RecipeBuilder';

type Mode = 'lists' | 'blank' | 'recipes';

export interface GroceryHomeProps {
  /** Opens a list (the route passes router navigation). */
  onOpenList: (id: string) => void;
  today?: Date;
}

function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/** The Grocery tab: open lists, then completed; create a blank list or build one from recipes. */
export function GroceryHome({ onOpenList, today }: GroceryHomeProps) {
  const t = useTheme();
  const lists = useGroceryLists();
  const [mode, setMode] = useState<Mode>('lists');

  const opened = (id: string) => {
    setMode('lists');
    onOpenList(id);
  };

  return (
    <Screen>
      <ScreenTitle subtitle="Buy only what the pantry does not already have.">Grocery</ScreenTitle>
      {mode === 'blank' ? <NewBlankList onCreated={opened} onCancel={() => setMode('lists')} /> : null}
      {mode === 'recipes' ? (
        <RecipeBuilder onCreated={opened} onCancel={() => setMode('lists')} today={today} />
      ) : null}
      {mode === 'lists' ? (
        <>
          <View style={{ flexDirection: 'row', gap: t.spacing.sm, flexWrap: 'wrap' }}>
            <Button label="From recipes" onPress={() => setMode('recipes')} />
            <Button label="New blank list" variant="quiet" onPress={() => setMode('blank')} />
          </View>
          <ListsBody lists={lists} onOpenList={onOpenList} />
        </>
      ) : null}
    </Screen>
  );
}

function ListsBody({
  lists,
  onOpenList,
}: {
  lists: ReturnType<typeof useGroceryLists>;
  onOpenList: (id: string) => void;
}) {
  const t = useTheme();
  if (lists.isPending) return <Loading label="Loading lists" />;
  if (lists.isError) return <ErrorState title="Could not load your lists" error={lists.error} onRetry={() => lists.refetch()} />;
  if (lists.data.length === 0) {
    return (
      <EmptyState
        title="No lists yet"
        message="Pick a few recipes and Leftovers lists only what your pantry is missing."
      />
    );
  }
  const { open, completed } = partitionLists(lists.data);
  return (
    <View style={{ gap: t.spacing.xl }}>
      <View>
        <SectionLabel right={String(open.length)}>Open</SectionLabel>
        {open.length === 0 ? (
          <AppText tone="muted" style={{ paddingVertical: t.spacing.sm }}>
            Nothing open. Start a new list above.
          </AppText>
        ) : (
          open.map((l) => <ListRow key={l.id} list={l} onPress={() => onOpenList(l.id)} />)
        )}
      </View>
      {completed.length > 0 ? (
        <View>
          <SectionLabel right={String(completed.length)}>Completed</SectionLabel>
          {completed.map((l) => (
            <ListRow key={l.id} list={l} onPress={() => onOpenList(l.id)} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function ListRow({ list, onPress }: { list: GroceryListWithItems; onPress: () => void }) {
  const { total, checked } = listProgress(list);
  const label = progressLabel(list);
  const detail = list.completed_at ? `Completed ${shortDate(list.completed_at)} · ${label}` : label;
  return (
    <MenuRow
      name={list.title}
      value={total ? `${checked}/${total}` : '0'}
      detail={detail}
      onPress={onPress}
      accessibilityLabel={`${list.title}, ${detail}`}
      testID={`grocery-list-${list.id}`}
    />
  );
}
