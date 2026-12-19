# Leftovers V1 spec

The shared contract for every V1 story. If a story needs to break it, change this file in the same pull request and say so.

## Product

Leftovers is a waste-prevention app. It tells you what is about to go bad, shows what to cook with it, and builds a grocery list that subtracts what you already have. V1 is "shipped" when a TestFlight build runs on Josh's iPhone and survives one real shopping trip. Target: 2027-01-03.

Core loop: what you have → what is at risk → what to cook → what to buy.

## Stack

- Expo SDK 58, expo-router (typed routes), React 19, TypeScript strict. Source under `src/`.
- Styling: React Native `StyleSheet` with the tokens in `src/constants/theme.ts`. No NativeWind, no inline colour literals outside the theme file.
- Server state: TanStack React Query. Client UI state: Zustand (only where needed). Forms: react-hook-form + zod.
- Backend: Supabase (Auth with email and password, Postgres with row-level security). Client in `src/data/supabase.ts`, reading `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
- Local dev and tests run against `npx supabase start` (Docker). Migrations in `supabase/migrations/`, seed in `supabase/seed.sql`. Config is `supabase/config.jsonc` (CLI 3.x). Local ports use the 553xx range (API 55321, DB 55322) because Docker Desktop on Josh's Mac held stale 543xx forwards; Studio and analytics are off.
- Notifications: `expo-notifications`, local scheduled only.
- Tests: jest-expo and React Native Testing Library. Pure logic in `src/domain/` has unit tests with no mocks.
- Scripts: `npm run lint`, `npm run typecheck`, `npm test` (non-watch), `npm run web`. CI runs the first three on every pull request.

## Design direction: the menu card

A restaurant menu, not a dashboard. Paper and ink, one loud accent, hairline rules, generous type.

| Token | Light | Dark |
|---|---|---|
| paper (background) | `#F4EFE6` | `#16130F` |
| ink (text) | `#16130F` | `#F4EFE6` |
| muted | `#6B6459` | `#A39B8E` |
| rule (hairlines) | `#16130F33` | `#F4EFE633` |
| card | `#FBF8F2` | `#1F1B16` |
| accent | `#FF4365` | `#FF4365` |
| expired | `#B3261E` | `#F2675E` |
| urgent | `#FF4365` | `#FF4365` |
| soon | `#D98E04` | `#F0B43C` |
| fine | `#4F7A4A` | `#8DB887` |

- Display type: Fraunces (serif, via `@expo-google-fonts/fraunces`) for screen titles and item names. Body: the system sans.
- Section labels: 11pt, uppercase, letter-spacing 1.5, muted, with a hairline rule beneath.
- Screen titles carry a "highlighter" bar: an accent block behind the lower third of the text.
- Lists read like menu lines: name on the left, a dotted leader, quantity and days-left on the right.
- Spacing scale 4, 8, 12, 16, 24, 32. Corner radius 4. No shadows; hairline borders instead.
- Urgency is always shown with a word as well as a colour ("2 days", "expired").

## Data model (Postgres, all user tables have RLS `user_id = auth.uid()`)

`ingredients`: `id uuid pk`, `user_id uuid`, `name text`, `key text` (normalised name, see below), `category` (produce, dairy, meat, seafood, grain, pantry, frozen, condiment, beverage, other), `quantity numeric`, `quantity_remaining numeric`, `unit` (g, kg, ml, l, tsp, tbsp, cup, pc), `state` (raw, cooked, leftover, frozen), `expiry_date date null`, `status` (active, used, wasted), `created_at`, `updated_at`, `finished_at null`.

`ingredient_events`: `id`, `ingredient_id`, `user_id`, `kind` (use, waste, adjust), `amount numeric`, `created_at`.

`recipes` (read-only to users, seeded): `id`, `slug unique`, `title`, `serves int`, `minutes int`, `steps text[]`, `tags text[]`.

`recipe_ingredients`: `id` (added in L0), `recipe_id`, `key text`, `name text`, `quantity numeric`, `unit`, `optional bool`.

`grocery_lists`: `id`, `user_id`, `title`, `created_at`, `completed_at null`.

`grocery_items`: `id`, `list_id`, `user_id`, `key`, `name`, `quantity numeric`, `unit`, `have_quantity numeric` (pantry amount subtracted when built), `checked bool`, `source_recipe_id null`.

## Domain logic (`src/domain/`, pure functions, `today` always passed in)

- `normaliseKey(name)`: lowercase, trim, strip punctuation, singularise, apply a small synonym map (for example "scallion" → "green onion"). Pantry items match recipe lines by `key`.
- `daysUntil(expiryDate, today)`.
- `urgency(ingredient, today)`: `expired` (< 0 days), `urgent` (0 to 2), `soon` (3 to 5), `fine` (> 5), `none` (no expiry date).
- `atRisk(ingredients, today)`: active items that are expired, urgent or soon; or partly used (`quantity_remaining < quantity`) and untouched for 3 days; or "forgotten" (not updated for 14 days). Each result carries its reasons. Sorted most urgent first.
- `convert(quantity, from, to)`: within mass (g, kg), volume (ml, l, tsp, tbsp, cup) and count (pc) only; returns null across dimensions. Metric kitchen measures: tsp 5 ml, tbsp 15 ml, cup 250 ml.
- `wasteScore(recipe, pantry, today)`: sum over matched non-optional and optional lines of urgent 3, soon 2, partly used or leftover state +1, fine 0.5; expired items score 0 and are flagged. Also returns `have`, `need` and coverage (share of non-optional lines covered).
- `rankRecipes(recipes, pantry, today)`: by score, then coverage, then minutes.
- `buildGroceryList(recipes, pantry, today, options?)`: merge lines by key and unit dimension, subtract `quantity_remaining` of active, non-expired pantry items, drop lines fully covered, record `have_quantity`.
- `planNotifications(ingredients, today)`: for each active item with an expiry date, one at 09:00 local two days before and one at 09:00 on the day; none in the past; at most one notification per day (grouped: "3 items expire in 2 days").

L0 additions and readings (all in `src/domain/`):

- `buildGroceryList` takes `today` because "non-expired" needs it. Optional lines are skipped unless `{ includeOptional: true }`. Merged lines use the first line's unit; `source_recipe_id` is null when a line merges several recipes.
- `wasteScore`: an item with no expiry date scores like fine (0.5). Expired matches do not count as covered; they land in `need` and in `expired`.
- `applyIngredientEvent(item, kind, amount, now)`: use and waste subtract and floor at 0; reaching 0 finishes the item as used or wasted. Adjust is a signed correction and never finishes the item.
- Helpers: `urgencyLabel` (the word: "today", "1 day", "expired"), `daysSince`, `toISODate`, `addDays`, `isPartlyUsed`.
- `parseQuantityText(text)` (integration pass): the one rule for typed quantities. A dot is the decimal separator; a comma is one only when one or two digits end the input ("1,5", "0,25"); anything else with a comma ("1,000") is rejected with `AMBIGUOUS_COMMA_MESSAGE`, never guessed.

## Routes (`src/app/`)

- `(auth)/sign-in.tsx`, `(auth)/sign-up.tsx`
- `(tabs)/index.tsx` Pantry dashboard · `(tabs)/ingredients.tsx` · `(tabs)/recipes.tsx` · `(tabs)/grocery.tsx`
- `ingredient/new.tsx`, `ingredient/[id]/index.tsx`, `ingredient/[id]/edit.tsx`
- `recipe/[id].tsx`, `grocery/[id].tsx`, `settings.tsx`

Tabs use `expo-router/js-tabs` (a themeable JS tab bar). Settings is reached from the Pantry title row; L4 keeps that link. The web build is a single-page app (`web.output: "single"`).

## Stories

| # | Story | Owns |
|---|---|---|
| L0 | Foundation: fresh SDK 58 app, theme and UI primitives, migrations, auth, data hooks, all domain logic, route skeleton, lint, tests, CI, AGENTS.md | everything, once |
| L1 | Add and edit an ingredient | `src/app/ingredient/new.tsx`, `ingredient/[id]/edit.tsx`, `src/features/ingredient-form/` |
| L3 | Ingredient detail: log partial use, mark used or wasted, delete | `src/app/ingredient/[id]/index.tsx`, `src/features/ingredient-detail/` |
| L2 | Ingredient list: sort by expiry, urgency colour and word, filter by category and state, search | `src/app/(tabs)/ingredients.tsx`, `src/features/ingredient-list/` |
| L4 | Pantry dashboard: at-risk sections with reasons, counts, quick add, link to top recipe | `src/app/(tabs)/index.tsx`, `src/features/pantry/` |
| L5 | Recipes: about 30 original seeded recipes, ranked suggestions, detail with have and need markers | `src/app/(tabs)/recipes.tsx`, `src/app/recipe/`, `src/features/recipes/`, `supabase/seed.sql` |
| L6 | Grocery lists: build from chosen recipes minus pantry, manual add, check off, complete | `src/app/(tabs)/grocery.tsx`, `src/app/grocery/`, `src/features/grocery/` |
| L7 | Expiry notifications and settings: permission, reschedule on pantry change, toggle, sign out | `src/app/settings.tsx`, `src/features/notifications/` |

After L0, stories touch only the paths they own. A change to `src/domain/`, `src/data/`, `src/components/ui/`, the theme or a migration is called out at the top of the pull request.

## Acceptance for every story

- Lint, typecheck and tests green. New logic has tests; each screen has at least one render test.
- Works in the web build (`npm run web`) in light and dark mode, at phone width.
- Empty, loading and error states exist. Text inputs have labels; touch targets are at least 44pt.
- No secrets in the repo (it is public). `.env` is ignored; `.env.example` lists the names.

## Out of V1

Overbuy warnings, a separate notifications screen, tile and list toggle, recipe create and edit, meal plans, nutrition data, barcode and receipt scanning, waste analytics, PDF export, public App Store release.
