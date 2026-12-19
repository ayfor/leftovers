import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { applyIngredientEvent, normaliseKey, type IngredientEventKind } from '@/domain';

import { queryKeys } from './query-client';
import { supabase } from './supabase';
import type { Ingredient, IngredientEvent, IngredientPatch, IngredientStatusFilter, NewIngredient } from './types';

/** Ingredients for the signed-in user, soonest expiry first (no date last). Active only by default. */
export function useIngredients({ status = 'active' }: { status?: IngredientStatusFilter } = {}) {
  return useQuery({
    queryKey: queryKeys.ingredients.list(status),
    queryFn: async (): Promise<Ingredient[]> => {
      let query = supabase
        .from('ingredients')
        .select('*')
        .order('expiry_date', { ascending: true, nullsFirst: false })
        .order('name');
      if (status !== 'all') query = query.eq('status', status);
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });
}

export function useIngredient(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.ingredients.detail(id ?? ''),
    enabled: !!id,
    queryFn: async (): Promise<Ingredient> => {
      const { data, error } = await supabase.from('ingredients').select('*').eq('id', id!).single();
      if (error) throw error;
      return data;
    },
  });
}

/** Event history for one ingredient, newest first. */
export function useIngredientEvents(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.ingredients.events(id ?? ''),
    enabled: !!id,
    queryFn: async (): Promise<IngredientEvent[]> => {
      const { data, error } = await supabase
        .from('ingredient_events')
        .select('*')
        .eq('ingredient_id', id!)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

function useInvalidateIngredients() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: queryKeys.ingredients.all });
}

export function useCreateIngredient() {
  const invalidate = useInvalidateIngredients();
  return useMutation({
    mutationFn: async (input: NewIngredient): Promise<Ingredient> => {
      const { data, error } = await supabase
        .from('ingredients')
        .insert({
          ...input,
          key: input.key ?? normaliseKey(input.name),
          quantity_remaining: input.quantity_remaining ?? input.quantity,
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: invalidate,
  });
}

/** Patches an ingredient. Changing `name` without `key` recomputes the key. */
export function useUpdateIngredient() {
  const invalidate = useInvalidateIngredients();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: IngredientPatch }): Promise<Ingredient> => {
      const next = patch.name !== undefined && patch.key === undefined ? { ...patch, key: normaliseKey(patch.name) } : patch;
      const { data, error } = await supabase.from('ingredients').update(next).eq('id', id).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: invalidate,
  });
}

export function useDeleteIngredient() {
  const invalidate = useInvalidateIngredients();
  return useMutation({
    mutationFn: async (id: string): Promise<void> => {
      const { error } = await supabase.from('ingredients').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export interface LogIngredientEventInput {
  id: string;
  kind: IngredientEventKind;
  /** use/waste: amount taken off (>= 0). adjust: signed correction. In the ingredient's unit. */
  amount: number;
}

/**
 * Records a use, waste or adjust event and applies it to the ingredient (quantity_remaining,
 * status, finished_at) via domain applyIngredientEvent. Two writes, not one transaction: the event
 * is written after the ingredient update succeeds. Returns the updated ingredient.
 */
export function useLogIngredientEvent() {
  const invalidate = useInvalidateIngredients();
  return useMutation({
    mutationFn: async ({ id, kind, amount }: LogIngredientEventInput): Promise<Ingredient> => {
      const current = await supabase.from('ingredients').select('*').eq('id', id).single();
      if (current.error) throw current.error;
      const next = applyIngredientEvent(current.data, kind, amount, new Date().toISOString());
      const updated = await supabase.from('ingredients').update(next).eq('id', id).select().single();
      if (updated.error) throw updated.error;
      const event = await supabase.from('ingredient_events').insert({ ingredient_id: id, kind, amount });
      if (event.error) throw event.error;
      return updated.data;
    },
    onSuccess: invalidate,
  });
}
