import { normaliseKey } from '@/domain';

import type { SeedRecipe } from './recipes';

const q = (s: string) => `'${s.replace(/'/g, "''")}'`;
const arr = (items: readonly string[]) => `array[${items.map(q).join(', ')}]::text[]`;

/**
 * Builds supabase/seed.sql from the seed recipes. The SQL is idempotent so it can be applied to a
 * running database (psql) as well as by `supabase db reset`:
 * recipes no longer in the seed are removed first, then recipes upsert by id (the stable identity,
 * so a renamed slug cannot collide on the primary key), and each recipe's lines are replaced.
 */
export function buildSeedSql(recipes: readonly SeedRecipe[]): string {
  const ids = recipes.map((r) => q(r.id)).join(', ');
  const recipeRows = recipes
    .map(
      (r) =>
        `  (${q(r.id)}, ${q(r.slug)}, ${q(r.title)}, ${r.serves}, ${r.minutes},\n    ${arr(r.steps)},\n    ${arr(r.tags)})`,
    )
    .join(',\n');
  const lineRows = recipes
    .flatMap((r) =>
      r.lines.map(
        ([name, quantity, unit, optional = false]) =>
          `  (${q(r.slug)}, ${q(normaliseKey(name))}, ${q(name)}, ${quantity}, ${q(unit)}, ${optional})`,
      ),
    )
    .join(',\n');

  return `-- Seeded recipes for Leftovers: ${recipes.length} original recipes aimed at using things up.
-- GENERATED from src/features/recipes/seed/recipes.ts. Do not edit by hand; regenerate with
--   WRITE_SEED=1 npx jest src/features/recipes/__tests__/seed.test.ts
-- Line keys equal normaliseKey(name) from src/domain/keys.ts (checked by that test).
--
-- Idempotent: safe on a fresh \`supabase db reset\` and safe to re-apply to a running database
-- (psql -1 -f supabase/seed.sql). Recipes upsert by their stable id, so grocery items that point at
-- a recipe survive a re-seed and a slug can be renamed; each recipe's lines are replaced.

-- Recipes that are no longer part of the seed (their grocery items keep the row, source set null).
delete from public.recipes where id not in (${ids});

insert into public.recipes (id, slug, title, serves, minutes, steps, tags) values
${recipeRows}
on conflict (id) do update set
  slug = excluded.slug,
  title = excluded.title,
  serves = excluded.serves,
  minutes = excluded.minutes,
  steps = excluded.steps,
  tags = excluded.tags;

-- Replace every seeded recipe's lines.
delete from public.recipe_ingredients where recipe_id in (${ids});

insert into public.recipe_ingredients (recipe_id, key, name, quantity, unit, optional)
select r.id, v.key, v.name, v.quantity, v.unit::public.unit, v.optional
from (values
${lineRows}
) as v (slug, key, name, quantity, unit, optional)
join public.recipes r on r.slug = v.slug;
`;
}
