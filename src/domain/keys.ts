/** Whole-key synonyms applied after singularising. Keep small; add as real data needs it. */
export const SYNONYMS: Readonly<Record<string, string>> = {
  scallion: 'green onion',
  'spring onion': 'green onion',
  coriander: 'cilantro',
  'coriander leaf': 'cilantro',
  aubergine: 'eggplant',
  courgette: 'zucchini',
  capsicum: 'bell pepper',
  'garbanzo bean': 'chickpea',
  'minced beef': 'ground beef',
  'beef mince': 'ground beef',
  prawn: 'shrimp',
  rocket: 'arugula',
  'confectioners sugar': 'icing sugar',
  'powdered sugar': 'icing sugar',
  'caster sugar': 'superfine sugar',
  'double cream': 'heavy cream',
  'whipping cream': 'heavy cream',
  // L5: names people type for leftovers and common variants used by the seeded recipes.
  'roast chicken': 'cooked chicken',
  'rotisserie chicken': 'cooked chicken',
  'leftover chicken': 'cooked chicken',
  'leftover rice': 'cooked rice',
  'plain yogurt': 'yogurt',
  'greek yogurt': 'yogurt',
  'cheddar cheese': 'cheddar',
  'parmesan cheese': 'parmesan',
  'chicken broth': 'chicken stock',
  'vegetable broth': 'vegetable stock',
};

/** Words that end in "s" but are already singular (or uncountable). */
const INVARIANT = new Set([
  'asparagus',
  'couscous',
  'hummus',
  'molasses',
  'swiss',
  'citrus',
  'brussels',
  'chives',
  'grits',
  'oats',
  'greens',
  'series',
]);

const IRREGULAR: Readonly<Record<string, string>> = {
  leaves: 'leaf',
  loaves: 'loaf',
  halves: 'half',
  knives: 'knife',
  potatoes: 'potato',
  tomatoes: 'tomato',
  mangoes: 'mango',
  geese: 'goose',
  mice: 'mouse',
};

/** Singularises one English word with a small rule set (good enough for ingredient names). */
export function singularise(word: string): string {
  if (word.length <= 3 || INVARIANT.has(word)) return word;
  if (IRREGULAR[word]) return IRREGULAR[word];
  if (word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  if (word.endsWith('oes')) return word.slice(0, -2);
  if (/(ch|sh|x|z|ss)es$/.test(word)) return word.slice(0, -2);
  if (word.endsWith('ss') || word.endsWith('us') || word.endsWith('is')) return word;
  if (word.endsWith('s')) return word.slice(0, -1);
  return word;
}

/**
 * Normalised matching key for an ingredient name: lowercase, trimmed, punctuation stripped,
 * last word singularised, synonyms applied. Pantry items match recipe lines by this key.
 */
export function normaliseKey(name: string): string {
  const cleaned = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  if (!cleaned) return '';
  const words = cleaned.split(' ');
  words[words.length - 1] = singularise(words[words.length - 1]);
  const key = words.join(' ');
  return SYNONYMS[key] ?? key;
}
