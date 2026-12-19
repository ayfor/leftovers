import fs from 'node:fs';
import path from 'node:path';

import { normaliseKey, UNITS } from '@/domain';

import { buildSeedSql } from '../seed/generate';
import { SEED_RECIPES } from '../seed/recipes';

const SEED_PATH = path.resolve(__dirname, '../../../../supabase/seed.sql');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

if (process.env.WRITE_SEED) fs.writeFileSync(SEED_PATH, buildSeedSql(SEED_RECIPES));

/** Parses the recipe_ingredients VALUES tuples straight out of the SQL file. */
function parseSeedLines(sql: string) {
  const re = /^ {2}\('([a-z0-9-]+)', '((?:[^']|'')*)', '((?:[^']|'')*)', ([0-9.]+), '([a-z]+)', (true|false)\)/gm;
  return [...sql.matchAll(re)].map((m) => ({
    slug: m[1],
    key: m[2].replace(/''/g, "'"),
    name: m[3].replace(/''/g, "'"),
    quantity: Number(m[4]),
    unit: m[5],
    optional: m[6] === 'true',
  }));
}

describe('supabase/seed.sql', () => {
  const sql = fs.readFileSync(SEED_PATH, 'utf8');
  const lines = parseSeedLines(sql);

  it('is the generated output of the seed recipes (no hand edits, no drift)', () => {
    expect(sql).toBe(buildSeedSql(SEED_RECIPES));
  });

  it('has a line for every seeded ingredient', () => {
    expect(lines).toHaveLength(SEED_RECIPES.reduce((n, r) => n + r.lines.length, 0));
  });

  it('keys every line with exactly normaliseKey(name)', () => {
    const wrong = lines.filter((l) => l.key !== normaliseKey(l.name));
    expect(wrong).toEqual([]);
  });

  it('uses only spec units and positive quantities', () => {
    for (const l of lines) {
      expect(UNITS).toContain(l.unit);
      expect(l.quantity).toBeGreaterThan(0);
    }
  });

  it('removes stale recipes before upserting by the stable id, so a renamed slug cannot collide', () => {
    const del = sql.indexOf('delete from public.recipes where id not in (');
    const ins = sql.indexOf('insert into public.recipes');
    expect(del).toBeGreaterThan(-1);
    expect(del).toBeLessThan(ins);
    expect(sql).toContain('on conflict (id) do update set\n  slug = excluded.slug,');
  });

  it('points every line at a seeded slug', () => {
    const slugs = new Set(SEED_RECIPES.map((r) => r.slug));
    expect(lines.filter((l) => !slugs.has(l.slug))).toEqual([]);
  });
});

describe('seed recipes', () => {
  it('has about 30 recipes with unique slugs and ids', () => {
    expect(SEED_RECIPES.length).toBeGreaterThanOrEqual(28);
    expect(new Set(SEED_RECIPES.map((r) => r.slug)).size).toBe(SEED_RECIPES.length);
    expect(new Set(SEED_RECIPES.map((r) => r.id)).size).toBe(SEED_RECIPES.length);
    for (const r of SEED_RECIPES) expect(r.id).toMatch(UUID);
  });

  it('gives every recipe steps, tags, a positive size and at least two required lines', () => {
    for (const r of SEED_RECIPES) {
      expect(r.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(r.serves).toBeGreaterThan(0);
      expect(r.minutes).toBeGreaterThan(0);
      expect(r.steps.length).toBeGreaterThanOrEqual(3);
      expect(r.tags.length).toBeGreaterThan(0);
      expect(r.lines.filter((l) => !l[3]).length).toBeGreaterThanOrEqual(2);
    }
  });

  it('never repeats a key within one recipe', () => {
    for (const r of SEED_RECIPES) {
      const keys = r.lines.map(([name]) => normaliseKey(name));
      expect(new Set(keys).size).toBe(keys.length);
    }
  });

  it('shares keys across recipes so pantry items match more than one', () => {
    const counts = new Map<string, number>();
    for (const r of SEED_RECIPES) for (const [name] of r.lines) {
      const key = normaliseKey(name);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    for (const key of ['egg', 'onion', 'garlic', 'spinach', 'cooked rice', 'cooked chicken', 'bread', 'milk']) {
      expect(counts.get(key) ?? 0).toBeGreaterThanOrEqual(3);
    }
  });

  it('matches what a person types for leftovers through the synonym map', () => {
    expect(normaliseKey('Roast chicken')).toBe('cooked chicken');
    expect(normaliseKey('leftover rice')).toBe('cooked rice');
    expect(normaliseKey('Greek yogurt')).toBe('yogurt');
    expect(normaliseKey('Cheddar cheese')).toBe('cheddar');
    expect(normaliseKey('Chicken broth')).toBe('chicken stock');
  });
});
