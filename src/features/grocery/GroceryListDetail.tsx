import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import {
  AppText,
  Button,
  EmptyState,
  ErrorState,
  Loading,
  Screen,
  ScreenTitle,
  SectionLabel,
  TextField,
  errorMessage,
} from '@/components/ui';
import {
  queryKeys,
  useCompleteGroceryList,
  useCreateIngredient,
  useDeleteGroceryItem,
  useDeleteGroceryList,
  useGroceryList,
  useIngredients,
  useUpdateGroceryItem,
  type GroceryItem,
  type GroceryListWithItems,
} from '@/data';
import { useTheme } from '@/hooks/use-theme';

import { AddItemForm } from './AddItemForm';
import {
  categoriesByKey,
  formatQuantity,
  pantryDraftsFromChecked,
  parseQuantity,
  partitionItems,
  progressLabel,
} from './logic';
import { Checkbox, ConfirmBar, ItemLine } from './parts';

export interface GroceryListDetailProps {
  id: string | undefined;
  /** Leaves the screen after the list is deleted or when it is not found. */
  onExit: () => void;
}

/** PostgREST "no rows" for .single(), and Postgres "invalid uuid" for a malformed id. */
function isNotFound(error: unknown): boolean {
  const code = typeof error === 'object' && error && 'code' in error ? (error as { code?: string }).code : undefined;
  return code === 'PGRST116' || code === '22P02';
}

export function GroceryListDetail({ id, onExit }: GroceryListDetailProps) {
  const query = useGroceryList(id);

  let body;
  if (!id || (query.isError && isNotFound(query.error))) {
    body = (
      <EmptyState
        title="List not found"
        message="It may have been deleted."
        action={{ label: 'Back to lists', onPress: onExit }}
      />
    );
  } else if (query.isPending) {
    body = <Loading label="Loading list" />;
  } else if (query.isError) {
    body = <ErrorState title="Could not load this list" error={query.error} onRetry={() => query.refetch()} />;
  } else {
    body = <ListBody list={query.data} onExit={onExit} />;
  }
  return <Screen edges={['left', 'right', 'bottom']}>{body}</Screen>;
}

type Panel = 'none' | 'add' | 'complete' | 'delete';

function ListBody({ list, onExit }: { list: GroceryListWithItems; onExit: () => void }) {
  const t = useTheme();
  const qc = useQueryClient();
  const update = useUpdateGroceryItem();
  const complete = useCompleteGroceryList();
  const removeList = useDeleteGroceryList();
  const createIngredient = useCreateIngredient();
  const allIngredients = useIngredients({ status: 'all' });

  const [panel, setPanel] = useState<Panel>('none');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [addToPantry, setAddToPantry] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [pantryAdded, setPantryAdded] = useState<number | null>(null);
  // Items already added to the pantry in this session, so a retry after a partial failure skips them.
  const addedIds = useRef(new Set<string>());

  const done = !!list.completed_at;
  const { unchecked, checked } = partitionItems(list.items);
  const known = useMemo(() => categoriesByKey(allIngredients.data ?? []), [allIngredients.data]);

  const toggle = async (item: GroceryItem) => {
    setActionError(null);
    const key = queryKeys.groceryLists.detail(list.id);
    await qc.cancelQueries({ queryKey: key });
    qc.setQueryData<GroceryListWithItems>(key, (old) =>
      old ? { ...old, items: old.items.map((i) => (i.id === item.id ? { ...i, checked: !item.checked } : i)) } : old,
    );
    try {
      await update.mutateAsync({ id: item.id, patch: { checked: !item.checked } });
    } catch (e) {
      setActionError(errorMessage(e) ?? 'Could not update the item');
      qc.invalidateQueries({ queryKey: key });
    }
  };

  const onComplete = async () => {
    setActionError(null);
    setCompleting(true);
    try {
      if (addToPantry) {
        for (const item of checked) {
          if (addedIds.current.has(item.id)) continue;
          const [draft] = pantryDraftsFromChecked([item], known);
          if (!draft) continue;
          await createIngredient.mutateAsync(draft);
          addedIds.current.add(item.id);
        }
        setPantryAdded(addedIds.current.size);
      }
      await complete.mutateAsync(list.id);
      setPanel('none');
    } catch (e) {
      const added = addedIds.current.size;
      setActionError(
        `${errorMessage(e) ?? 'Could not complete the list'}${added ? ` (${added} added to the pantry so far; try again to finish)` : ''}`,
      );
    } finally {
      setCompleting(false);
    }
  };

  const onDelete = async () => {
    setActionError(null);
    try {
      await removeList.mutateAsync(list.id);
      onExit();
    } catch (e) {
      setActionError(errorMessage(e) ?? 'Could not delete the list');
    }
  };

  const subtitle = done
    ? `Completed ${new Date(list.completed_at!).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · ${progressLabel(list)}`
    : progressLabel(list);

  const renderItem = (item: GroceryItem) => (
    <View key={item.id}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Checkbox
          checked={item.checked}
          onPress={() => toggle(item)}
          label={item.name}
          disabled={done}
          testID={`check-${item.id}`}
        />
        <Pressable
          onPress={() => setEditingId(editingId === item.id ? null : item.id)}
          disabled={done}
          accessibilityRole="button"
          accessibilityLabel={`Edit ${item.name}, ${formatQuantity(item.quantity, item.unit)}`}
          accessibilityHint="Change the quantity or delete the item"
          style={({ pressed }) => [{ flex: 1 }, pressed && { opacity: 0.6 }]}>
          <ItemLine
            name={item.name}
            value={formatQuantity(item.quantity, item.unit)}
            note={item.have_quantity > 0 ? `have ${formatQuantity(item.have_quantity, item.unit)}` : null}
            struck={item.checked}
          />
        </Pressable>
      </View>
      {editingId === item.id && !done ? <EditItem item={item} onClose={() => setEditingId(null)} /> : null}
    </View>
  );

  return (
    <>
      <ScreenTitle subtitle={subtitle}>{list.title}</ScreenTitle>

      {actionError ? (
        <AppText tone="expired" accessibilityRole="alert">
          {actionError}
        </AppText>
      ) : null}
      {pantryAdded ? (
        <AppText tone="fine" accessibilityLiveRegion="polite">
          {`Added ${pantryAdded} ${pantryAdded === 1 ? 'item' : 'items'} to your pantry.`}
        </AppText>
      ) : null}

      {list.items.length === 0 ? (
        <EmptyState
          title="Nothing on this list"
          message={done ? undefined : 'Add what you need by hand.'}
        />
      ) : (
        <>
          <View>
            <SectionLabel right={String(unchecked.length)}>{done ? 'Not bought' : 'To buy'}</SectionLabel>
            {unchecked.length === 0 ? (
              <AppText tone="muted" style={{ paddingVertical: t.spacing.sm }}>
                Everything is in the basket.
              </AppText>
            ) : (
              unchecked.map(renderItem)
            )}
          </View>
          {checked.length > 0 ? (
            <View>
              <SectionLabel right={String(checked.length)}>In the basket</SectionLabel>
              {checked.map(renderItem)}
            </View>
          ) : null}
        </>
      )}

      {!done && panel === 'add' ? <AddItemForm listId={list.id} onDone={() => setPanel('none')} /> : null}

      {!done && panel === 'complete' ? (
        <ConfirmBar
          message="Complete this list?"
          confirmLabel="Complete list"
          onConfirm={onComplete}
          onCancel={() => setPanel('none')}
          loading={completing}>
          {checked.length > 0 ? (
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Checkbox
                checked={addToPantry}
                onPress={() => setAddToPantry((v) => !v)}
                label={`Add ${checked.length} checked ${checked.length === 1 ? 'item' : 'items'} to my pantry`}
                testID="add-to-pantry"
              />
              <View style={{ flex: 1 }}>
                <AppText>{`Add ${checked.length} checked ${checked.length === 1 ? 'item' : 'items'} to my pantry`}</AppText>
                <AppText variant="small" tone="muted">
                  As raw, with no expiry date. Set dates in the pantry.
                </AppText>
              </View>
            </View>
          ) : (
            <AppText variant="small" tone="muted">
              Nothing is checked, so nothing goes to the pantry.
            </AppText>
          )}
        </ConfirmBar>
      ) : null}

      {panel === 'delete' ? (
        <ConfirmBar
          danger
          message={`Delete “${list.title}” and its ${list.items.length} ${list.items.length === 1 ? 'item' : 'items'}?`}
          confirmLabel="Delete list"
          onConfirm={onDelete}
          onCancel={() => setPanel('none')}
          loading={removeList.isPending}
        />
      ) : null}

      {panel === 'none' ? (
        <View style={{ flexDirection: 'row', gap: t.spacing.sm, flexWrap: 'wrap' }}>
          {!done ? <Button label="Add item" variant="quiet" onPress={() => setPanel('add')} /> : null}
          {!done ? <Button label="Complete list" onPress={() => setPanel('complete')} /> : null}
          <Button label="Delete list" variant="danger" onPress={() => setPanel('delete')} />
        </View>
      ) : null}
    </>
  );
}

function EditItem({ item, onClose }: { item: GroceryItem; onClose: () => void }) {
  const t = useTheme();
  const update = useUpdateGroceryItem();
  const remove = useDeleteGroceryItem();
  const [text, setText] = useState(String(item.quantity));
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    const quantity = parseQuantity(text);
    if (quantity === null) {
      setError('Enter a number above 0');
      return;
    }
    setError(null);
    try {
      await update.mutateAsync({ id: item.id, patch: { quantity } });
      onClose();
    } catch (e) {
      setError(errorMessage(e) ?? 'Could not save');
    }
  };

  const del = async () => {
    setError(null);
    try {
      await remove.mutateAsync(item.id);
      onClose();
    } catch (e) {
      setError(errorMessage(e) ?? 'Could not delete');
    }
  };

  return (
    <View
      style={{
        gap: t.spacing.md,
        padding: t.spacing.md,
        marginBottom: t.spacing.sm,
        borderRadius: t.radius,
        borderWidth: t.hairline,
        borderColor: t.colors.rule,
        backgroundColor: t.colors.card,
      }}>
      <TextField
        label={`Quantity (${item.unit})`}
        value={text}
        onChangeText={setText}
        onSubmitEditing={save}
        keyboardType="decimal-pad"
        inputMode="decimal"
        error={error ?? undefined}
        autoFocus
      />
      <View style={{ flexDirection: 'row', gap: t.spacing.sm, flexWrap: 'wrap' }}>
        <Button label="Save" onPress={save} loading={update.isPending} disabled={remove.isPending} />
        <Button
          label="Delete item"
          variant="danger"
          onPress={del}
          loading={remove.isPending}
          disabled={update.isPending}
          accessibilityLabel={`Delete ${item.name}`}
        />
        <Button label="Cancel" variant="quiet" onPress={onClose} />
      </View>
    </View>
  );
}
