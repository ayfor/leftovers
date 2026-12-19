import { useQuery } from '@tanstack/react-query';

import * as data from '@/data';
import { act, fireEvent, makeTestQueryClient, renderWithProviders, screen, waitFor, within } from '@/test/render';

import { GroceryListDetail } from '../GroceryListDetail';
import { failed, groceryItem, groceryList, ingredient, mutation, ok, pending } from './mocks';

jest.mock('@/data', () => ({
  ...jest.requireActual('@/data'),
  useGroceryList: jest.fn(),
  useIngredients: jest.fn(),
  useUpdateGroceryItem: jest.fn(),
  useDeleteGroceryItem: jest.fn(),
  useAddGroceryItem: jest.fn(),
  useCompleteGroceryList: jest.fn(),
  useDeleteGroceryList: jest.fn(),
  useCreateIngredient: jest.fn(),
}));

const m = data as jest.Mocked<typeof data>;
type Any = never;

let mut: Record<
  'update' | 'deleteItem' | 'add' | 'complete' | 'deleteList' | 'createIngredient',
  ReturnType<typeof mutation>
>;

function setList(result: unknown) {
  m.useGroceryList.mockReturnValue(result as Any);
}

const LIST = groceryList({
  items: [
    groceryItem({ name: 'milk', quantity: 1, unit: 'l', checked: true }),
    groceryItem({ name: 'flour', quantity: 300, unit: 'g', have_quantity: 200 }),
    groceryItem({ name: 'egg', quantity: 4, unit: 'pc', checked: true }),
    groceryItem({ name: 'apple', quantity: 2, unit: 'pc' }),
  ],
});

beforeEach(() => {
  jest.clearAllMocks();
  mut = {
    update: mutation(),
    deleteItem: mutation(),
    add: mutation(),
    complete: mutation(),
    deleteList: mutation(),
    createIngredient: mutation(),
  };
  m.useUpdateGroceryItem.mockReturnValue(mut.update as Any);
  m.useDeleteGroceryItem.mockReturnValue(mut.deleteItem as Any);
  m.useAddGroceryItem.mockReturnValue(mut.add as Any);
  m.useCompleteGroceryList.mockReturnValue(mut.complete as Any);
  m.useDeleteGroceryList.mockReturnValue(mut.deleteList as Any);
  m.useCreateIngredient.mockReturnValue(mut.createIngredient as Any);
  m.useIngredients.mockReturnValue(ok([ingredient({ key: 'milk', category: 'dairy' })]) as Any);
});

describe('GroceryListDetail states', () => {
  it('shows loading', async () => {
    setList(pending());
    await renderWithProviders(<GroceryListDetail id="list-1" onExit={jest.fn()} />);
    expect(screen.getByLabelText('Loading list')).toBeOnTheScreen();
  });

  it('shows not found for a missing list and goes back', async () => {
    setList(failed({ code: 'PGRST116', message: 'no rows' }));
    const onExit = jest.fn();
    await renderWithProviders(<GroceryListDetail id="gone" onExit={onExit} />);
    expect(screen.getByText('List not found')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Back to lists' }));
    expect(onExit).toHaveBeenCalled();
  });

  it('shows other errors with retry', async () => {
    const result = failed(new Error('offline'));
    setList(result);
    await renderWithProviders(<GroceryListDetail id="list-1" onExit={jest.fn()} />);
    expect(screen.getByText('Could not load this list')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(result.refetch).toHaveBeenCalled();
  });

  it('shows an empty list', async () => {
    setList(ok(groceryList()));
    await renderWithProviders(<GroceryListDetail id="list-1" onExit={jest.fn()} />, { scheme: 'dark' });
    expect(screen.getByText('Nothing on this list')).toBeOnTheScreen();
    expect(screen.getByText('No items')).toBeOnTheScreen();
  });
});

describe('GroceryListDetail items', () => {
  it('shows unchecked items first, then checked, with have notes', async () => {
    setList(ok(LIST));
    await renderWithProviders(<GroceryListDetail id="list-1" onExit={jest.fn()} />);
    const boxes = screen.getAllByRole('checkbox');
    expect(boxes.map((b) => [b.props.accessibilityLabel, b.props.accessibilityState.checked])).toEqual([
      ['apple', false],
      ['flour', false],
      ['egg', true],
      ['milk', true],
    ]);
    expect(screen.getByText('have 200 g')).toBeOnTheScreen();
    expect(screen.getByText('4 items · 2 checked')).toBeOnTheScreen();
  });

  it('checks an item', async () => {
    setList(ok(LIST));
    await renderWithProviders(<GroceryListDetail id="list-1" onExit={jest.fn()} />);
    await fireEvent.press(screen.getByRole('checkbox', { name: 'apple' }));
    await waitFor(() =>
      expect(mut.update.mutateAsync).toHaveBeenCalledWith({ id: 'apple', patch: { checked: true } }),
    );
  });

  it('edits a quantity and deletes an item', async () => {
    setList(ok(LIST));
    await renderWithProviders(<GroceryListDetail id="list-1" onExit={jest.fn()} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Edit flour, 300 g' }));
    const field = screen.getByLabelText('Quantity (g)');
    await fireEvent.changeText(field, 'lots');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Enter a number above 0, up to 100000')).toBeOnTheScreen();
    await fireEvent.changeText(field, '450');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(mut.update.mutateAsync).toHaveBeenCalledWith({ id: 'flour', patch: { quantity: 450 } }));

    await fireEvent.press(screen.getByRole('button', { name: 'Edit apple, 2' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Delete apple' }));
    await waitFor(() => expect(mut.deleteItem.mutateAsync).toHaveBeenCalledWith('apple'));
  });

  it('adds an item by hand with a normalised key', async () => {
    setList(ok(LIST));
    await renderWithProviders(<GroceryListDetail id="list-1" onExit={jest.fn()} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Add item' }));
    await fireEvent.changeText(screen.getByLabelText('Item'), 'Scallions');
    await fireEvent.changeText(screen.getByLabelText('Quantity'), '2');
    await fireEvent.press(screen.getByRole('button', { name: 'Add to list' }));
    await waitFor(() =>
      expect(mut.add.mutateAsync).toHaveBeenCalledWith({
        listId: 'list-1',
        item: { name: 'Scallions', key: 'green onion', quantity: 2, unit: 'pc' },
      }),
    );
  });
});

describe('GroceryListDetail complete and delete', () => {
  it('completes without touching the pantry by default', async () => {
    setList(ok(LIST));
    await renderWithProviders(<GroceryListDetail id="list-1" onExit={jest.fn()} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Complete list' }));
    const confirm = screen.getByTestId('confirm-bar');
    expect(within(confirm).getByRole('checkbox', { name: 'Add 2 checked items to my pantry' }).props.accessibilityState.checked).toBe(false);
    await fireEvent.press(within(confirm).getByRole('button', { name: 'Complete list' }));
    await waitFor(() => expect(mut.complete.mutateAsync).toHaveBeenCalledWith('list-1'));
    expect(mut.createIngredient.mutateAsync).not.toHaveBeenCalled();
  });

  it('adds checked items to the pantry when opted in', async () => {
    setList(ok(LIST));
    await renderWithProviders(<GroceryListDetail id="list-1" onExit={jest.fn()} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Complete list' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Add 2 checked items to my pantry' }));
    await fireEvent.press(within(screen.getByTestId('confirm-bar')).getByRole('button', { name: 'Complete list' }));
    await waitFor(() => expect(mut.complete.mutateAsync).toHaveBeenCalledWith('list-1'));
    expect(mut.createIngredient.mutateAsync.mock.calls.map((c) => c[0])).toEqual([
      { name: 'egg', key: 'egg', category: 'other', quantity: 4, unit: 'pc', state: 'raw', expiry_date: null },
      { name: 'milk', key: 'milk', category: 'dairy', quantity: 1, unit: 'l', state: 'raw', expiry_date: null },
    ]);
    expect(await screen.findByText('Added 2 items to your pantry.')).toBeOnTheScreen();
  });

  it('shows a completed list read-only', async () => {
    setList(ok(groceryList({ ...LIST, completed_at: '2027-01-02T10:00:00Z' })));
    await renderWithProviders(<GroceryListDetail id="list-1" onExit={jest.fn()} />);
    expect(screen.queryByRole('button', { name: 'Complete list' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add item' })).toBeNull();
    expect(screen.getByRole('checkbox', { name: 'apple' })).toBeDisabled();
    expect(screen.getByText(/^Completed /)).toBeOnTheScreen();
    expect(screen.getByText('Not bought')).toBeOnTheScreen();
  });

  it('drops the "Not bought" section when everything on a completed list was bought', async () => {
    const items = LIST.items.map((i) => ({ ...i, checked: true }));
    setList(ok(groceryList({ ...LIST, items, completed_at: '2027-01-02T10:00:00Z' })));
    await renderWithProviders(<GroceryListDetail id="list-1" onExit={jest.fn()} />);
    expect(screen.queryByText('Not bought')).toBeNull();
    expect(screen.queryByText('Everything is in the basket.')).toBeNull();
    expect(screen.getByText('Bought')).toBeOnTheScreen();
  });

  it('deletes the list after confirming', async () => {
    setList(ok(LIST));
    const onExit = jest.fn();
    await renderWithProviders(<GroceryListDetail id="list-1" onExit={onExit} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Delete list' }));
    expect(screen.getByText('Delete “Weekend shop” and its 4 items?')).toBeOnTheScreen();
    expect(mut.deleteList.mutateAsync).not.toHaveBeenCalled();
    await fireEvent.press(within(screen.getByTestId('confirm-bar')).getByRole('button', { name: 'Delete list' }));
    await waitFor(() => expect(onExit).toHaveBeenCalled());
    expect(mut.deleteList.mutateAsync).toHaveBeenCalledWith('list-1');
  });
});

/** Two presses in one act, before React re-renders: what a fast double tap does on a device. */
async function doublePress(el: Parameters<typeof fireEvent.press>[0]) {
  // fireEvent wraps each press in act(); starting the second before the first settles is the point.
  const spy = jest.spyOn(console, 'error').mockImplementation((msg: unknown) => {
    if (typeof msg === 'string' && msg.includes('overlapping act()')) return;
    throw new Error(String(msg));
  });
  try {
    await act(async () => {
      void fireEvent.press(el);
      void fireEvent.press(el);
    });
  } finally {
    spy.mockRestore();
  }
}

describe('GroceryListDetail check-off races and failures', () => {
  const detailKey = data.queryKeys.groceryLists.detail('list-1');

  /** A hook that serves the list from a real query cache whose refetches never settle (a hung network). */
  function useHungDetailQuery() {
    return useQuery({ queryKey: detailKey, queryFn: () => new Promise<never>(() => {}), staleTime: Infinity });
  }
  function cachedListClient() {
    const queryClient = makeTestQueryClient();
    queryClient.setQueryData(detailKey, LIST);
    m.useGroceryList.mockImplementation(useHungDetailQuery as Any);
    return queryClient;
  }
  const checkedState = (name: string) => screen.getByRole('checkbox', { name }).props.accessibilityState.checked;
  const cachedChecked = (qc: ReturnType<typeof makeTestQueryClient>, name: string) =>
    qc.getQueryData<data.GroceryListWithItems>(detailKey)!.items.find((i) => i.name === name)!.checked;

  it('rolls a failed write back even when the refetch cannot reach the server', async () => {
    const queryClient = cachedListClient();
    mut.update.mutateAsync.mockImplementation(() => Promise.reject(new Error('Failed to fetch')));
    await renderWithProviders(<GroceryListDetail id="list-1" onExit={jest.fn()} />, { queryClient });
    await fireEvent.press(screen.getByRole('checkbox', { name: 'apple' }));
    expect(await screen.findByText('Failed to fetch')).toBeOnTheScreen();
    expect(checkedState('apple')).toBe(false);
    expect(cachedChecked(queryClient, 'apple')).toBe(false);
  });

  it('keeps the saved value when a stale refetch lands while the write is in flight', async () => {
    const queryClient = cachedListClient();
    mut.update.mutateAsync.mockImplementation(async () => {
      // Another item's write finished and its refetch read this row before this write landed.
      queryClient.setQueryData(detailKey, LIST);
      return groceryItem({ name: 'apple', quantity: 2, checked: true });
    });
    await renderWithProviders(<GroceryListDetail id="list-1" onExit={jest.fn()} />, { queryClient });
    await fireEvent.press(screen.getByRole('checkbox', { name: 'apple' }));
    await waitFor(() => expect(checkedState('apple')).toBe(true));
    expect(cachedChecked(queryClient, 'apple')).toBe(true);
  });

  it('sends one write for a fast double tap, then toggles normally', async () => {
    const queryClient = cachedListClient();
    mut.update.mutateAsync.mockImplementation(async () => groceryItem({ name: 'apple', quantity: 2, checked: true }));
    await renderWithProviders(<GroceryListDetail id="list-1" onExit={jest.fn()} />, { queryClient });
    await doublePress(screen.getByRole('checkbox', { name: 'apple' }));
    expect(mut.update.mutateAsync).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(checkedState('apple')).toBe(true));
    mut.update.mutateAsync.mockImplementation(async () => groceryItem({ name: 'apple', quantity: 2, checked: false }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'apple' }));
    expect(mut.update.mutateAsync).toHaveBeenLastCalledWith({ id: 'apple', patch: { checked: false } });
  });

  it('adds each checked item to the pantry once when Complete is pressed twice quickly', async () => {
    setList(ok(LIST));
    await renderWithProviders(<GroceryListDetail id="list-1" onExit={jest.fn()} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Complete list' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Add 2 checked items to my pantry' }));
    await doublePress(within(screen.getByTestId('confirm-bar')).getByRole('button', { name: 'Complete list' }));
    await waitFor(() => expect(mut.complete.mutateAsync).toHaveBeenCalledTimes(1));
    expect(mut.createIngredient.mutateAsync).toHaveBeenCalledTimes(2);
  });
});
