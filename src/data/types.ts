import type { Database } from './database.types';

type PublicTables = Database['public']['Tables'];
export type Row<T extends keyof PublicTables> = PublicTables[T]['Row'];
export type InsertRow<T extends keyof PublicTables> = PublicTables[T]['Insert'];
export type UpdateRow<T extends keyof PublicTables> = PublicTables[T]['Update'];

export type Ingredient = Row<'ingredients'>;
export type IngredientEvent = Row<'ingredient_events'>;
export type Recipe = Row<'recipes'>;
export type RecipeIngredient = Row<'recipe_ingredients'>;
export type GroceryList = Row<'grocery_lists'>;
export type GroceryItem = Row<'grocery_items'>;

/** A recipe with its ingredient lines. Satisfies the domain's RecipeInput. */
export type RecipeWithLines = Recipe & { lines: RecipeIngredient[] };
export type GroceryListWithItems = GroceryList & { items: GroceryItem[] };

/**
 * Input for creating an ingredient. `key` defaults to normaliseKey(name), `quantity_remaining`
 * to `quantity`; `user_id` is filled by the database from the session.
 */
export type NewIngredient = Omit<
  InsertRow<'ingredients'>,
  'id' | 'user_id' | 'key' | 'quantity_remaining' | 'created_at' | 'updated_at' | 'finished_at'
> & { key?: string; quantity_remaining?: number };

export type IngredientPatch = Omit<UpdateRow<'ingredients'>, 'id' | 'user_id' | 'created_at' | 'updated_at'>;

/** Input for a grocery item. `key` defaults to normaliseKey(name); `have_quantity` to 0. */
export type NewGroceryItem = Omit<InsertRow<'grocery_items'>, 'id' | 'list_id' | 'user_id' | 'key'> & {
  key?: string;
};

export type GroceryItemPatch = Omit<UpdateRow<'grocery_items'>, 'id' | 'list_id' | 'user_id'>;

export type IngredientStatusFilter = Ingredient['status'] | 'all';
