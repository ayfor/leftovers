import { isPartlyUsed, urgency } from './urgency';
import type { PantryItem, RecipeInput, RecipeLine, Urgency } from './types';

/** Points per urgency level for a matched recipe line. No expiry date counts as fine. */
const URGENCY_POINTS: Readonly<Record<Urgency, number>> = {
  expired: 0,
  urgent: 3,
  soon: 2,
  fine: 0.5,
  none: 0.5,
};

export interface LineMatch<T extends PantryItem = PantryItem> {
  line: RecipeLine;
  item: T;
  points: number;
}

export interface WasteScore<T extends PantryItem = PantryItem> {
  recipeId: string;
  score: number;
  /** Share (0 to 1) of non-optional lines covered by usable pantry items. 1 when there are none. */
  coverage: number;
  /** Lines covered by a usable (active, non-expired) pantry item. */
  have: RecipeLine[];
  /** Lines with no usable pantry item, optional ones included (check `line.optional`). */
  need: RecipeLine[];
  /** Best pantry match per covered line and the points it earned. */
  matches: LineMatch<T>[];
  /** Expired pantry items that matched a line: scored 0 and flagged for the UI. */
  expired: T[];
}

function itemPoints(item: PantryItem, today: Date): number {
  const level = urgency(item, today);
  if (level === 'expired') return 0;
  const bonus = isPartlyUsed(item) || item.state === 'leftover' ? 1 : 0;
  return URGENCY_POINTS[level] + bonus;
}

/**
 * How well a recipe uses up the pantry. Per matched line (optional lines included), the best
 * active item scores urgent 3, soon 2, fine 0.5, plus 1 if partly used or leftover.
 * Expired items score 0 and are returned in `expired`.
 */
export function wasteScore<T extends PantryItem>(
  recipe: RecipeInput,
  pantry: readonly T[],
  today: Date,
): WasteScore<T> {
  const active = pantry.filter((p) => p.status === 'active');
  const have: RecipeLine[] = [];
  const need: RecipeLine[] = [];
  const matches: LineMatch<T>[] = [];
  const expired = new Set<T>();
  let score = 0;
  let required = 0;
  let requiredCovered = 0;

  for (const line of recipe.lines) {
    if (!line.optional) required += 1;
    let best: LineMatch<T> | null = null;
    for (const item of active) {
      if (item.key !== line.key) continue;
      if (urgency(item, today) === 'expired') {
        expired.add(item);
        continue;
      }
      const points = itemPoints(item, today);
      if (!best || points > best.points) best = { line, item, points };
    }
    if (best) {
      matches.push(best);
      have.push(line);
      score += best.points;
      if (!line.optional) requiredCovered += 1;
    } else {
      need.push(line);
    }
  }

  return {
    recipeId: recipe.id,
    score,
    coverage: required === 0 ? 1 : requiredCovered / required,
    have,
    need,
    matches,
    expired: [...expired],
  };
}

export interface RankedRecipe<R extends RecipeInput = RecipeInput, T extends PantryItem = PantryItem> {
  recipe: R;
  waste: WasteScore<T>;
}

/** Recipes ordered by waste score, then coverage, then fewest minutes. */
export function rankRecipes<R extends RecipeInput, T extends PantryItem>(
  recipes: readonly R[],
  pantry: readonly T[],
  today: Date,
): RankedRecipe<R, T>[] {
  return recipes
    .map((recipe) => ({ recipe, waste: wasteScore(recipe, pantry, today) }))
    .sort(
      (a, b) =>
        b.waste.score - a.waste.score ||
        b.waste.coverage - a.waste.coverage ||
        a.recipe.minutes - b.recipe.minutes,
    );
}
