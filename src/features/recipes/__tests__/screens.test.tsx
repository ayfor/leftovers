import { fireEvent, renderWithProviders, screen, waitFor } from '@/test/render';

import { RecipeDetail } from '../RecipeDetail';
import { RecipesScreen } from '../RecipesScreen';
import { pantryItem, recipeRow, TODAY } from './fixtures';

const mockPush = jest.fn();
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args), replace: (...args: unknown[]) => mockReplace(...args) },
}));

type Q = { data?: unknown; isPending?: boolean; isError?: boolean; isSuccess?: boolean; error?: unknown };
const mockState: { recipes: Q; recipe: Q; pantry: Q } = { recipes: {}, recipe: {}, pantry: {} };
const mockMutate = jest.fn();
const mockCreate = { mutate: mockMutate, isPending: false, isError: false, error: null as unknown };

function mockQuery(partial: Q) {
  return { isPending: false, isError: false, isSuccess: !partial.isPending && !partial.isError, refetch: jest.fn(), ...partial };
}

jest.mock('@/data', () => {
  const actual = jest.requireActual('@/data');
  return {
    ...actual,
    useRecipes: () => mockQuery(mockState.recipes),
    useRecipe: () => mockQuery(mockState.recipe),
    useIngredients: () => mockQuery(mockState.pantry),
    useCreateGroceryList: () => mockCreate,
  };
});

const pasta = recipeRow(
  'r1',
  'Garlicky spinach pasta',
  [
    ['Pasta', 200, 'g'],
    ['Spinach', 150, 'g'],
    ['Garlic', 2, 'pc'],
    ['Parmesan', 30, 'g', true],
  ],
  { minutes: 25, tags: ['dinner', 'vegetarian'], steps: ['Boil the pasta.', 'Wilt the spinach.', 'Toss together.'] },
);
const soup = recipeRow('r2', 'Tomato soup', [
  ['Tomatoes', 8, 'pc'],
  ['Onion', 1, 'pc'],
], { minutes: 50, tags: ['soup'] });

const spinach = pantryItem('Spinach', { expiry_date: '2027-01-04', quantity: 200, quantity_remaining: 120, unit: 'g' });
const parmesan = pantryItem('Parmesan', { expiry_date: '2026-12-30', quantity_remaining: 50, unit: 'g' });

beforeEach(() => {
  mockPush.mockClear();
  mockMutate.mockReset();
  mockCreate.isPending = false;
  mockCreate.isError = false;
  mockState.recipes = { data: [pasta, soup] };
  mockState.recipe = { data: pasta };
  mockState.pantry = { data: [spinach, parmesan] };
});

describe('RecipesScreen', () => {
  it('shows loading, then an error with retry', async () => {
    mockState.recipes = { isPending: true };
    const { rerender } = await renderWithProviders(<RecipesScreen today={TODAY} />);
    expect(screen.getByLabelText('Loading recipes')).toBeOnTheScreen();
    mockState.recipes = { isError: true, error: new Error('network down') };
    await rerender(<RecipesScreen today={TODAY} />);
    expect(screen.getByText('Could not load recipes')).toBeOnTheScreen();
    expect(screen.getByText('network down')).toBeOnTheScreen();
  });

  it('splits at-risk suggestions from everything else, with words and counts', async () => {
    await renderWithProviders(<RecipesScreen today={TODAY} />);
    expect(screen.getByText("Uses what's at risk")).toBeOnTheScreen();
    expect(screen.getByText('Everything else')).toBeOnTheScreen();
    const row = screen.getByRole('button', { name: /^Garlicky spinach pasta, 25 min, uses your spinach 2 days, Have 1 of 3/ });
    expect(row).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Tomato soup, 50 min, Have 0 of 2/ })).toBeOnTheScreen();
    await fireEvent.press(row);
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/recipe/[id]', params: { id: 'r1' } });
  });

  it('still lists recipes when the pantry is empty, and offers to add an ingredient', async () => {
    mockState.pantry = { data: [] };
    await renderWithProviders(<RecipesScreen today={TODAY} />, { scheme: 'dark' });
    expect(screen.getByText(/Your pantry is empty/)).toBeOnTheScreen();
    expect(screen.getByText('All recipes')).toBeOnTheScreen();
    expect(screen.queryByText("Uses what's at risk")).toBeNull();
    expect(screen.getByText('Tomato soup')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Add an ingredient' }));
    expect(mockPush).toHaveBeenCalledWith('/ingredient/new');
  });

  it('searches by title and filters by tag, with a no-match state', async () => {
    await renderWithProviders(<RecipesScreen today={TODAY} />);
    await fireEvent.changeText(screen.getByLabelText('Search recipes'), 'soup');
    expect(screen.queryByText('Garlicky spinach pasta')).toBeNull();
    expect(screen.getByText('Tomato soup')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Tag dinner' }));
    expect(screen.getByText('No recipes match')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Clear search' }));
    expect(screen.getByText('Garlicky spinach pasta')).toBeOnTheScreen();
  });

  it('shows a pantry error but keeps the recipes', async () => {
    mockState.pantry = { isError: true, error: new Error('nope') };
    await renderWithProviders(<RecipesScreen today={TODAY} />);
    expect(screen.getByText(/Could not load your pantry/)).toBeOnTheScreen();
    expect(screen.getByText('Tomato soup')).toBeOnTheScreen();
  });

  it('shows an empty state with no recipes at all', async () => {
    mockState.recipes = { data: [] };
    await renderWithProviders(<RecipesScreen today={TODAY} />);
    expect(screen.getByText('No recipes yet')).toBeOnTheScreen();
  });
});

describe('RecipeDetail', () => {
  it('shows loading and error states', async () => {
    mockState.recipe = { isPending: true };
    const { rerender } = await renderWithProviders(<RecipeDetail id="r1" today={TODAY} />);
    expect(screen.getByLabelText('Loading recipe')).toBeOnTheScreen();
    mockState.recipe = { isError: true, error: new Error('missing') };
    await rerender(<RecipeDetail id="r1" today={TODAY} />);
    expect(screen.getByText('Could not load this recipe')).toBeOnTheScreen();
  });

  it('shows not found, not a raw database error, for an unknown or malformed id', async () => {
    mockState.recipe = { isError: true, error: { code: 'PGRST116', message: 'Cannot coerce the result to a single JSON object' } };
    const { rerender } = await renderWithProviders(<RecipeDetail id="missing" today={TODAY} />);
    expect(screen.getByText('Recipe not found')).toBeOnTheScreen();
    expect(screen.queryByText(/Cannot coerce/)).toBeNull();
    mockState.recipe = { isError: true, error: { code: '22P02', message: 'invalid input syntax for type uuid' } };
    await rerender(<RecipeDetail id="nope" today={TODAY} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Back to recipes' }));
    expect(mockReplace).toHaveBeenCalledWith('/recipes');
  });

  it('marks have and need lines, flags expired items, and numbers the steps', async () => {
    await renderWithProviders(<RecipeDetail id="r1" today={TODAY} />, { scheme: 'dark' });
    expect(screen.getByRole('header', { name: 'Garlicky spinach pasta' })).toBeOnTheScreen();
    expect(screen.getByText('Serves 2 · 25 min')).toBeOnTheScreen();
    expect(screen.getByText('vegetarian')).toBeOnTheScreen();
    expect(screen.getByText('Have 1 of 3')).toBeOnTheScreen();
    expect(screen.getByLabelText('Spinach, 150 g, have, You have 120 g, 2 days, 30 g short')).toBeOnTheScreen();
    expect(screen.getByLabelText('Pasta, 200 g, need')).toBeOnTheScreen();
    expect(screen.getByLabelText('Parmesan, 30 g, need, Yours (50 g) has expired, expired, optional')).toBeOnTheScreen();
    expect(screen.getByText('Wilt the spinach.')).toBeOnTheScreen();
    expect(screen.getByText('3')).toBeOnTheScreen();
  });

  it('builds a grocery list of what is missing and opens it', async () => {
    mockMutate.mockImplementation((_vars, opts) => opts.onSuccess({ id: 'list-9', items: [] }));
    await renderWithProviders(<RecipeDetail id="r1" today={TODAY} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Add what I need to a grocery list' }));
    expect(mockMutate).toHaveBeenCalledTimes(1);
    const { title, items } = mockMutate.mock.calls[0][0];
    expect(title).toBe('Garlicky spinach pasta');
    // Spinach: 150 needed, 120 on hand. Pasta and garlic missing. Optional parmesan skipped.
    expect(items).toEqual([
      { key: 'pasta', name: 'Pasta', quantity: 200, unit: 'g', have_quantity: 0, source_recipe_id: 'r1' },
      { key: 'spinach', name: 'Spinach', quantity: 30, unit: 'g', have_quantity: 120, source_recipe_id: 'r1' },
      { key: 'garlic', name: 'Garlic', quantity: 2, unit: 'pc', have_quantity: 0, source_recipe_id: 'r1' },
    ]);
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/grocery/[id]', params: { id: 'list-9' } });
  });

  it('creates one list when the button is tapped twice before the request settles', async () => {
    // A pending mutation: no callbacks fire, and the mocked isPending has not re-rendered yet.
    mockMutate.mockImplementation(() => undefined);
    await renderWithProviders(<RecipeDetail id="r1" today={TODAY} />);
    const button = screen.getByRole('button', { name: 'Add what I need to a grocery list' });
    await fireEvent.press(button);
    await fireEvent.press(button);
    expect(mockMutate).toHaveBeenCalledTimes(1);
  });

  it('allows a retry after a failed create', async () => {
    mockMutate.mockImplementation((_vars, opts) => opts.onSettled?.());
    await renderWithProviders(<RecipeDetail id="r1" today={TODAY} />);
    const button = screen.getByRole('button', { name: 'Add what I need to a grocery list' });
    await fireEvent.press(button);
    await fireEvent.press(button);
    expect(mockMutate).toHaveBeenCalledTimes(2);
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('says so instead of creating an empty list when nothing is missing', async () => {
    mockState.recipe = { data: soup };
    mockState.pantry = {
      data: [pantryItem('Tomatoes', { quantity: 10, quantity_remaining: 10 }), pantryItem('Onion')],
    };
    await renderWithProviders(<RecipeDetail id="r2" today={TODAY} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Add what I need to a grocery list' }));
    expect(mockMutate).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByText('You already have everything this recipe needs.')).toBeOnTheScreen());
  });

  it('shows a create error', async () => {
    mockCreate.isError = true;
    mockCreate.error = new Error('insert failed');
    await renderWithProviders(<RecipeDetail id="r1" today={TODAY} />);
    expect(screen.getByText('Could not create the list: insert failed')).toBeOnTheScreen();
  });
});
