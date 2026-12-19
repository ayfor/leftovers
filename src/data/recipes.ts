import { useQuery } from '@tanstack/react-query';

import { queryKeys } from './query-client';
import { supabase } from './supabase';
import type { RecipeWithLines } from './types';

const RECIPE_SELECT = '*, lines:recipe_ingredients(*)';

/** Every seeded recipe with its ingredient lines, by title. */
export function useRecipes() {
  return useQuery({
    queryKey: queryKeys.recipes.list(),
    staleTime: 10 * 60_000,
    queryFn: async (): Promise<RecipeWithLines[]> => {
      const { data, error } = await supabase.from('recipes').select(RECIPE_SELECT).order('title');
      if (error) throw error;
      return data;
    },
  });
}

export function useRecipe(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.recipes.detail(id ?? ''),
    enabled: !!id,
    staleTime: 10 * 60_000,
    queryFn: async (): Promise<RecipeWithLines> => {
      const { data, error } = await supabase.from('recipes').select(RECIPE_SELECT).eq('id', id!).single();
      if (error) throw error;
      return data;
    },
  });
}
