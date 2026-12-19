-- Placeholder seed: 3 recipes. Story L5 replaces this file with about 30 original recipes.
-- Keys must match normaliseKey() in src/domain/keys.ts.

insert into public.recipes (id, slug, title, serves, minutes, steps, tags) values
  ('00000000-0000-4000-8000-000000000001', 'tomato-egg-scramble', 'Tomato egg scramble', 2, 15,
    array['Whisk the eggs with a pinch of salt.', 'Soften the tomato and green onion in oil.', 'Add the eggs and stir gently until just set.'],
    array['breakfast', 'quick']),
  ('00000000-0000-4000-8000-000000000002', 'fridge-fried-rice', 'Fridge fried rice', 2, 20,
    array['Fry the onion and carrot until soft.', 'Add the cooked rice and press it flat to crisp.', 'Push aside, scramble the egg, then toss with soy sauce.'],
    array['leftovers', 'quick']),
  ('00000000-0000-4000-8000-000000000003', 'spinach-pasta', 'Garlicky spinach pasta', 2, 25,
    array['Boil the pasta.', 'Sweat the garlic in butter, then wilt the spinach.', 'Toss with pasta, a splash of pasta water and parmesan.'],
    array['dinner', 'vegetarian']);

insert into public.recipe_ingredients (recipe_id, key, name, quantity, unit, optional) values
  ('00000000-0000-4000-8000-000000000001', 'egg', 'Eggs', 4, 'pc', false),
  ('00000000-0000-4000-8000-000000000001', 'tomato', 'Tomatoes', 2, 'pc', false),
  ('00000000-0000-4000-8000-000000000001', 'green onion', 'Green onion', 1, 'pc', true),
  ('00000000-0000-4000-8000-000000000002', 'cooked rice', 'Cooked rice', 400, 'g', false),
  ('00000000-0000-4000-8000-000000000002', 'egg', 'Eggs', 2, 'pc', false),
  ('00000000-0000-4000-8000-000000000002', 'carrot', 'Carrot', 1, 'pc', false),
  ('00000000-0000-4000-8000-000000000002', 'onion', 'Onion', 1, 'pc', false),
  ('00000000-0000-4000-8000-000000000002', 'soy sauce', 'Soy sauce', 2, 'tbsp', false),
  ('00000000-0000-4000-8000-000000000003', 'pasta', 'Pasta', 200, 'g', false),
  ('00000000-0000-4000-8000-000000000003', 'spinach', 'Spinach', 150, 'g', false),
  ('00000000-0000-4000-8000-000000000003', 'garlic', 'Garlic', 2, 'pc', false),
  ('00000000-0000-4000-8000-000000000003', 'butter', 'Butter', 1, 'tbsp', false),
  ('00000000-0000-4000-8000-000000000003', 'parmesan', 'Parmesan', 30, 'g', true);
