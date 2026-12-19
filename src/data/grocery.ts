import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { normaliseKey } from '@/domain';

import { queryKeys } from './query-client';
import { supabase } from './supabase';
import type { GroceryItem, GroceryItemPatch, GroceryList, GroceryListWithItems, NewGroceryItem } from './types';

const LIST_SELECT = '*, items:grocery_items(*)';

function toItemRow(listId: string, item: NewGroceryItem) {
  return { ...item, list_id: listId, key: item.key ?? normaliseKey(item.name) };
}

/** The user's grocery lists with items, newest first. */
export function useGroceryLists() {
  return useQuery({
    queryKey: queryKeys.groceryLists.list(),
    queryFn: async (): Promise<GroceryListWithItems[]> => {
      const { data, error } = await supabase
        .from('grocery_lists')
        .select(LIST_SELECT)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useGroceryList(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.groceryLists.detail(id ?? ''),
    enabled: !!id,
    queryFn: async (): Promise<GroceryListWithItems> => {
      const { data, error } = await supabase.from('grocery_lists').select(LIST_SELECT).eq('id', id!).single();
      if (error) throw error;
      return data;
    },
  });
}

function useInvalidateGrocery() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: queryKeys.groceryLists.all });
}

/**
 * Creates a list and its items (for example from domain buildGroceryList()). If the items insert
 * fails the new list is deleted so no empty list is left behind.
 */
export function useCreateGroceryList() {
  const invalidate = useInvalidateGrocery();
  return useMutation({
    mutationFn: async ({ title, items = [] }: { title: string; items?: NewGroceryItem[] }): Promise<GroceryListWithItems> => {
      const list = await supabase.from('grocery_lists').insert({ title }).select().single();
      if (list.error) throw list.error;
      if (items.length === 0) return { ...list.data, items: [] };
      const inserted = await supabase
        .from('grocery_items')
        .insert(items.map((i) => toItemRow(list.data.id, i)))
        .select();
      if (inserted.error) {
        await supabase.from('grocery_lists').delete().eq('id', list.data.id);
        throw inserted.error;
      }
      return { ...list.data, items: inserted.data };
    },
    onSuccess: invalidate,
  });
}

export function useAddGroceryItem() {
  const invalidate = useInvalidateGrocery();
  return useMutation({
    mutationFn: async ({ listId, item }: { listId: string; item: NewGroceryItem }): Promise<GroceryItem> => {
      const { data, error } = await supabase.from('grocery_items').insert(toItemRow(listId, item)).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: invalidate,
  });
}

/** Patches an item (check off, change quantity). Changing `name` without `key` recomputes the key. */
export function useUpdateGroceryItem() {
  const invalidate = useInvalidateGrocery();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: GroceryItemPatch }): Promise<GroceryItem> => {
      const next = patch.name !== undefined && patch.key === undefined ? { ...patch, key: normaliseKey(patch.name) } : patch;
      const { data, error } = await supabase.from('grocery_items').update(next).eq('id', id).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: invalidate,
  });
}

export function useDeleteGroceryItem() {
  const invalidate = useInvalidateGrocery();
  return useMutation({
    mutationFn: async (id: string): Promise<void> => {
      const { error } = await supabase.from('grocery_items').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

/** Sets completed_at to now. Does not touch the pantry; L6 decides what completing adds. */
export function useCompleteGroceryList() {
  const invalidate = useInvalidateGrocery();
  return useMutation({
    mutationFn: async (id: string): Promise<GroceryList> => {
      const { data, error } = await supabase
        .from('grocery_lists')
        .update({ completed_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: invalidate,
  });
}

/** Deletes a list; its items cascade. */
export function useDeleteGroceryList() {
  const invalidate = useInvalidateGrocery();
  return useMutation({
    mutationFn: async (id: string): Promise<void> => {
      const { error } = await supabase.from('grocery_lists').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}
