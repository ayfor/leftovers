import { ingredientRow, queryResult } from '@/features/pantry/__tests__/fixtures';
import { fireEvent, renderWithProviders, screen } from '@/test/render';

import { IngredientList } from '../IngredientList';

const mockPush = jest.fn();
const mockIngredients = jest.fn();

jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('@/data', () => ({
  ...jest.requireActual('@/data'),
  useIngredients: (args: unknown) => mockIngredients(args),
}));

/** Saturday 2027-01-02, 08:00 local. */
const TODAY = new Date(2027, 0, 2, 8, 0, 0);

const rows = [
  ingredientRow({ name: 'Rice', category: 'grain', expiry_date: null, unit: 'g', quantity: 1000, quantity_remaining: 400 }),
  ingredientRow({ name: 'Milk', category: 'dairy', expiry_date: '2027-01-01', unit: 'l', quantity: 2, quantity_remaining: 2 }),
  ingredientRow({ name: 'Chili', category: 'other', state: 'leftover', expiry_date: '2027-01-05' }),
  ingredientRow({ name: 'Spinach', category: 'produce', expiry_date: '2027-01-02', unit: 'g', quantity: 200, quantity_remaining: 200 }),
];
const finished = [
  ingredientRow({ name: 'Bread', status: 'used', finished_at: '2027-01-01T10:00:00Z' }),
  ingredientRow({ name: 'Lettuce', status: 'wasted', finished_at: '2027-01-02T07:00:00Z' }),
];

beforeEach(() => {
  mockPush.mockClear();
  mockIngredients.mockImplementation(({ status }: { status: string }) =>
    queryResult({ data: status === 'active' ? rows : [...rows, ...finished] }),
  );
});

function rowNames() {
  return screen.getAllByRole('button').map((b) => b.props.accessibilityLabel as string);
}

describe('IngredientList', () => {
  it('lists active items by expiry with quantity and urgency word', async () => {
    await renderWithProviders(<IngredientList today={TODAY} />);
    const labels = rowNames().filter((l) => /^(Rice|Milk|Chili|Spinach),/.test(l));
    expect(labels).toEqual(['Milk, 2 l, expired', 'Spinach, 200 g, today', 'Chili, 1 pc, 3 days', 'Rice, 400 g']);
    expect(screen.getByText('Grain · raw · 400 g of 1000 g left · no date')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Milk, 2 l, expired' }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/ingredient/[id]', params: { id: rows[1].id } });
    await fireEvent.press(screen.getByRole('button', { name: 'Add an ingredient' }));
    expect(mockPush).toHaveBeenLastCalledWith('/ingredient/new');
  });

  it('searches and filters, with a no-match state that clears', async () => {
    await renderWithProviders(<IngredientList today={TODAY} />, { scheme: 'dark' });
    await fireEvent.changeText(screen.getByLabelText('Search'), 'mil');
    expect(screen.getByText('Milk')).toBeOnTheScreen();
    expect(screen.queryByText('Rice')).toBeNull();

    await fireEvent.changeText(screen.getByLabelText('Search'), '');
    await fireEvent.press(screen.getByRole('button', { name: 'Leftover' }));
    expect(screen.getByText('Chili')).toBeOnTheScreen();
    expect(screen.queryByText('Milk')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Dairy' }));
    expect(screen.getByText('No matches')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByText('Rice')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'All categories' })).toBeSelected();
  });

  it('shows finished items with their used or wasted word', async () => {
    await renderWithProviders(<IngredientList today={TODAY} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Finished' }));
    expect(mockIngredients).toHaveBeenLastCalledWith({ status: 'all' });
    expect(screen.getByRole('button', { name: 'Lettuce, 1 pc, wasted' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Bread, 1 pc, used' })).toBeOnTheScreen();
    expect(screen.queryByText('Milk')).toBeNull();
  });

  it('invites the first add when empty', async () => {
    mockIngredients.mockReturnValue(queryResult({ data: [] }));
    await renderWithProviders(<IngredientList today={TODAY} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Add your first ingredient' }));
    expect(mockPush).toHaveBeenCalledWith('/ingredient/new');
  });

  it('shows loading and error states', async () => {
    mockIngredients.mockReturnValue(queryResult({ pending: true }));
    const { rerender } = await renderWithProviders(<IngredientList today={TODAY} />);
    expect(screen.getByLabelText('Loading ingredients')).toBeOnTheScreen();

    const failed = queryResult({ error: new Error('offline') });
    mockIngredients.mockReturnValue(failed);
    await rerender(<IngredientList today={TODAY} />);
    expect(screen.getByText("Couldn't load ingredients")).toBeOnTheScreen();
    expect(screen.getByText('offline')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(failed.refetch).toHaveBeenCalled();
  });
});
