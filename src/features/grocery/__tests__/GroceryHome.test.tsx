import * as data from '@/data';
import { fireEvent, renderWithProviders, screen, waitFor } from '@/test/render';

import { GroceryHome } from '../GroceryHome';
import { failed, groceryItem, groceryList, ingredient, mutation, ok, pending, recipeWithLines } from './mocks';

jest.mock('@/data', () => ({
  ...jest.requireActual('@/data'),
  useGroceryLists: jest.fn(),
  useRecipes: jest.fn(),
  useIngredients: jest.fn(),
  useCreateGroceryList: jest.fn(),
}));

const m = data as jest.Mocked<typeof data>;
const TODAY = new Date(2027, 0, 2, 8, 0, 0);

function setLists(result: unknown) {
  m.useGroceryLists.mockReturnValue(result as ReturnType<typeof data.useGroceryLists>);
}

beforeEach(() => {
  jest.clearAllMocks();
  m.useRecipes.mockReturnValue(ok([]) as unknown as ReturnType<typeof data.useRecipes>);
  m.useIngredients.mockReturnValue(ok([]) as unknown as ReturnType<typeof data.useIngredients>);
  m.useCreateGroceryList.mockReturnValue(mutation() as unknown as ReturnType<typeof data.useCreateGroceryList>);
});

describe('GroceryHome lists', () => {
  it('shows loading', async () => {
    setLists(pending());
    await renderWithProviders(<GroceryHome onOpenList={jest.fn()} />);
    expect(screen.getByLabelText('Loading lists')).toBeOnTheScreen();
  });

  it('shows an error with retry', async () => {
    const result = failed(new Error('network down'));
    setLists(result);
    await renderWithProviders(<GroceryHome onOpenList={jest.fn()} />);
    expect(screen.getByText('Could not load your lists')).toBeOnTheScreen();
    expect(screen.getByText('network down')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(result.refetch).toHaveBeenCalled();
  });

  it('shows the empty state', async () => {
    setLists(ok([]));
    await renderWithProviders(<GroceryHome onOpenList={jest.fn()} />, { scheme: 'dark' });
    expect(screen.getByText('No lists yet')).toBeOnTheScreen();
  });

  it('lists open lists before completed ones with counts, and opens a list', async () => {
    const onOpenList = jest.fn();
    setLists(
      ok([
        groceryList({
          id: 'done',
          title: 'Last week',
          completed_at: '2027-01-01T12:00:00Z',
          items: [groceryItem({ name: 'a', checked: true })],
        }),
        groceryList({
          id: 'open',
          title: 'This week',
          items: [groceryItem({ name: 'a', checked: true }), groceryItem({ name: 'b' }), groceryItem({ name: 'c' })],
        }),
      ]),
    );
    await renderWithProviders(<GroceryHome onOpenList={onOpenList} />);
    const rows = screen.getAllByRole('button', { name: /week/ });
    expect(rows.map((r) => r.props.accessibilityLabel)).toEqual([
      'This week, 3 items · 1 checked',
      expect.stringMatching(/^Last week, Completed .* · 1 item · all checked$/),
    ]);
    expect(screen.getByText('1/3')).toBeOnTheScreen();
    await fireEvent.press(rows[0]);
    expect(onOpenList).toHaveBeenCalledWith('open');
  });
});

describe('GroceryHome create', () => {
  it('creates a blank list with a title', async () => {
    setLists(ok([]));
    const create = mutation(() => Promise.resolve({ id: 'new-list' }));
    m.useCreateGroceryList.mockReturnValue(create as unknown as ReturnType<typeof data.useCreateGroceryList>);
    const onOpenList = jest.fn();
    await renderWithProviders(<GroceryHome onOpenList={onOpenList} />);
    await fireEvent.press(screen.getByRole('button', { name: 'New blank list' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Create list' }));
    expect(await screen.findByText('Give the list a name')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('List title'), ' Market ');
    await fireEvent.press(screen.getByRole('button', { name: 'Create list' }));
    await waitFor(() => expect(onOpenList).toHaveBeenCalledWith('new-list'));
    expect(create.mutateAsync).toHaveBeenCalledWith({ title: 'Market' });
  });

  it('previews a list from recipes minus the pantry, counts skipped lines and creates it', async () => {
    setLists(ok([]));
    m.useRecipes.mockReturnValue(
      ok([
        recipeWithLines('r1', 'Pancakes', [
          { key: 'flour', quantity: 500, unit: 'g' },
          { key: 'egg', quantity: 2, unit: 'pc' },
          { key: 'milk', quantity: 300, unit: 'ml' },
        ]),
        recipeWithLines('r2', 'Tomato soup', [{ key: 'tomato', quantity: 6, unit: 'pc' }]),
      ]) as unknown as ReturnType<typeof data.useRecipes>,
    );
    m.useIngredients.mockReturnValue(
      ok([
        ingredient({ key: 'flour', quantity: 1, quantity_remaining: 0.2, unit: 'kg' }),
        ingredient({ key: 'egg', quantity: 12, quantity_remaining: 6, unit: 'pc' }),
      ]) as unknown as ReturnType<typeof data.useIngredients>,
    );
    const create = mutation(() => Promise.resolve({ id: 'built' }));
    m.useCreateGroceryList.mockReturnValue(create as unknown as ReturnType<typeof data.useCreateGroceryList>);
    const onOpenList = jest.fn();
    await renderWithProviders(<GroceryHome onOpenList={onOpenList} today={TODAY} />);

    await fireEvent.press(screen.getByRole('button', { name: 'From recipes' }));
    await fireEvent.changeText(screen.getByLabelText('Search recipes'), 'pan');
    expect(screen.queryByRole('checkbox', { name: 'Tomato soup' })).toBeNull();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Pancakes' }));

    expect(screen.getByText('have 200 g')).toBeOnTheScreen();
    expect(screen.getByText('300 g')).toBeOnTheScreen();
    expect(screen.getByText('Skipped 1 item: you already have it')).toBeOnTheScreen();
    expect(screen.getByText('egg (2)')).toBeOnTheScreen();
    expect(screen.getByLabelText('List title').props.value).toBe('Pancakes');

    await fireEvent.press(screen.getByRole('button', { name: 'Create list (2)' }));
    await waitFor(() => expect(onOpenList).toHaveBeenCalledWith('built'));
    expect(create.mutateAsync).toHaveBeenCalledWith({
      title: 'Pancakes',
      items: [
        { key: 'flour', name: 'flour', quantity: 300, unit: 'g', have_quantity: 200, source_recipe_id: 'r1' },
        { key: 'milk', name: 'milk', quantity: 300, unit: 'ml', have_quantity: 0, source_recipe_id: 'r1' },
      ],
    });
  });

  it('says so when the pantry covers everything and blocks creating', async () => {
    setLists(ok([]));
    m.useRecipes.mockReturnValue(
      ok([recipeWithLines('r1', 'Eggs', [{ key: 'egg', quantity: 2, unit: 'pc' }])]) as unknown as ReturnType<
        typeof data.useRecipes
      >,
    );
    m.useIngredients.mockReturnValue(
      ok([ingredient({ key: 'egg', quantity: 6, quantity_remaining: 6 })]) as unknown as ReturnType<
        typeof data.useIngredients
      >,
    );
    await renderWithProviders(<GroceryHome onOpenList={jest.fn()} today={TODAY} />);
    await fireEvent.press(screen.getByRole('button', { name: 'From recipes' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Eggs' }));
    expect(screen.getByText('Your pantry already covers every line. Nothing to buy.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Create list' })).toBeDisabled();
  });

  it('shows an error when the pantry cannot be read', async () => {
    setLists(ok([]));
    m.useIngredients.mockReturnValue(failed(new Error('nope')) as unknown as ReturnType<typeof data.useIngredients>);
    await renderWithProviders(<GroceryHome onOpenList={jest.fn()} />);
    await fireEvent.press(screen.getByRole('button', { name: 'From recipes' }));
    expect(screen.getByText('Could not read your pantry')).toBeOnTheScreen();
  });
});
