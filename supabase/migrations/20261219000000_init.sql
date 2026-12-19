-- Leftovers V1 schema. Contract: docs/v1-spec.md "Data model".

-- Enums --------------------------------------------------------------------

create type public.ingredient_category as enum (
  'produce', 'dairy', 'meat', 'seafood', 'grain', 'pantry', 'frozen', 'condiment', 'beverage', 'other'
);
create type public.unit as enum ('g', 'kg', 'ml', 'l', 'tsp', 'tbsp', 'cup', 'pc');
create type public.ingredient_state as enum ('raw', 'cooked', 'leftover', 'frozen');
create type public.ingredient_status as enum ('active', 'used', 'wasted');
create type public.ingredient_event_kind as enum ('use', 'waste', 'adjust');

-- updated_at trigger -------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ingredients --------------------------------------------------------------

create table public.ingredients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  key text not null,
  category public.ingredient_category not null default 'other',
  quantity numeric not null check (quantity >= 0),
  quantity_remaining numeric not null check (quantity_remaining >= 0),
  unit public.unit not null default 'pc',
  state public.ingredient_state not null default 'raw',
  expiry_date date,
  status public.ingredient_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  finished_at timestamptz
);

create index ingredients_user_status_idx on public.ingredients (user_id, status);
create index ingredients_user_expiry_idx on public.ingredients (user_id, expiry_date);
create index ingredients_user_key_idx on public.ingredients (user_id, key);

create trigger ingredients_set_updated_at
  before update on public.ingredients
  for each row execute function public.set_updated_at();

alter table public.ingredients enable row level security;

create policy "ingredients: owner select" on public.ingredients
  for select to authenticated using (user_id = (select auth.uid()));
create policy "ingredients: owner insert" on public.ingredients
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "ingredients: owner update" on public.ingredients
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "ingredients: owner delete" on public.ingredients
  for delete to authenticated using (user_id = (select auth.uid()));

-- ingredient_events --------------------------------------------------------

create table public.ingredient_events (
  id uuid primary key default gen_random_uuid(),
  ingredient_id uuid not null references public.ingredients (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind public.ingredient_event_kind not null,
  amount numeric not null,
  created_at timestamptz not null default now()
);

create index ingredient_events_ingredient_idx on public.ingredient_events (ingredient_id, created_at desc);
create index ingredient_events_user_idx on public.ingredient_events (user_id);

alter table public.ingredient_events enable row level security;

create policy "ingredient_events: owner select" on public.ingredient_events
  for select to authenticated using (user_id = (select auth.uid()));
create policy "ingredient_events: owner insert" on public.ingredient_events
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.ingredients i where i.id = ingredient_id and i.user_id = (select auth.uid()))
  );
create policy "ingredient_events: owner update" on public.ingredient_events
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "ingredient_events: owner delete" on public.ingredient_events
  for delete to authenticated using (user_id = (select auth.uid()));

-- recipes (seeded, read-only to users) -------------------------------------

create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  serves int not null check (serves > 0),
  minutes int not null check (minutes > 0),
  steps text[] not null default '{}',
  tags text[] not null default '{}'
);

alter table public.recipes enable row level security;

create policy "recipes: authenticated read" on public.recipes
  for select to authenticated using (true);

create table public.recipe_ingredients (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  key text not null,
  name text not null,
  quantity numeric not null check (quantity >= 0),
  unit public.unit not null,
  optional boolean not null default false
);

create index recipe_ingredients_recipe_idx on public.recipe_ingredients (recipe_id);
create index recipe_ingredients_key_idx on public.recipe_ingredients (key);

alter table public.recipe_ingredients enable row level security;

create policy "recipe_ingredients: authenticated read" on public.recipe_ingredients
  for select to authenticated using (true);

-- No insert/update/delete policies: with RLS on, writes from anon/authenticated are denied.
revoke insert, update, delete on public.recipes, public.recipe_ingredients from anon, authenticated;

-- grocery_lists ------------------------------------------------------------

create table public.grocery_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index grocery_lists_user_idx on public.grocery_lists (user_id, created_at desc);

alter table public.grocery_lists enable row level security;

create policy "grocery_lists: owner select" on public.grocery_lists
  for select to authenticated using (user_id = (select auth.uid()));
create policy "grocery_lists: owner insert" on public.grocery_lists
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "grocery_lists: owner update" on public.grocery_lists
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "grocery_lists: owner delete" on public.grocery_lists
  for delete to authenticated using (user_id = (select auth.uid()));

-- grocery_items ------------------------------------------------------------

create table public.grocery_items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.grocery_lists (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  key text not null,
  name text not null,
  quantity numeric not null check (quantity >= 0),
  unit public.unit not null,
  have_quantity numeric not null default 0 check (have_quantity >= 0),
  checked boolean not null default false,
  source_recipe_id uuid references public.recipes (id) on delete set null
);

create index grocery_items_list_idx on public.grocery_items (list_id);
create index grocery_items_user_idx on public.grocery_items (user_id);

alter table public.grocery_items enable row level security;

create policy "grocery_items: owner select" on public.grocery_items
  for select to authenticated using (user_id = (select auth.uid()));
create policy "grocery_items: owner insert" on public.grocery_items
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.grocery_lists l where l.id = list_id and l.user_id = (select auth.uid()))
  );
create policy "grocery_items: owner update" on public.grocery_items
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "grocery_items: owner delete" on public.grocery_items
  for delete to authenticated using (user_id = (select auth.uid()));
