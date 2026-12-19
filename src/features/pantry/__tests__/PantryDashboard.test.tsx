import { fireEvent, renderWithProviders, screen } from '@/test/render';

import { PantryDashboard } from '../PantryDashboard';
import { ingredientRow, queryResult, recipeRow } from './fixtures';

const mockPush = jest.fn();
const mockIngredients = jest.fn();
const mockRecipes = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
  Link: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('@/data', () => ({
  ...jest.requireActual('@/data'),
  useIngredients: () => mockIngredients(),
  useRecipes: () => mockRecipes(),
}));

/** Saturday 2027-01-02, 08:00 local. */
const TODAY = new Date(2027, 0, 2, 8, 0, 0);

beforeEach(() => {
  mockPush.mockClear();
  mockRecipes.mockReturnValue(queryResult({ data: [] }));
});

describe('PantryDashboard', () => {
  it('shows loading, then keeps the Settings link', async () => {
    mockIngredients.mockReturnValue(queryResult({ pending: true }));
    await renderWithProviders(<PantryDashboard today={TODAY} />);
    expect(screen.getByRole('header', { name: 'Pantry' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Loading your pantry')).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: 'Settings' })).toBeOnTheScreen();
  });

  it('shows an error with retry', async () => {
    const result = queryResult({ error: new Error('network down') });
    mockIngredients.mockReturnValue(result);
    await renderWithProviders(<PantryDashboard today={TODAY} />);
    expect(screen.getByText("Couldn't load your pantry")).toBeOnTheScreen();
    expect(screen.getByText('network down')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(result.refetch).toHaveBeenCalled();
  });

  it('invites the first add when the pantry is empty', async () => {
    mockIngredients.mockReturnValue(queryResult({ data: [] }));
    await renderWithProviders(<PantryDashboard today={TODAY} />);
    expect(screen.getByText('Your pantry is empty')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Add your first ingredient' }));
    expect(mockPush).toHaveBeenCalledWith('/ingredient/new');
  });

  it('says so pleasantly when nothing is at risk, and still shows counts', async () => {
    mockIngredients.mockReturnValue(queryResult({ data: [ingredientRow({ expiry_date: '2027-02-01' })] }));
    await renderWithProviders(<PantryDashboard today={TODAY} />, { scheme: 'dark' });
    expect(screen.getByText('Nothing at risk. Everything is fresh.')).toBeOnTheScreen();
    expect(screen.getByText('All clear')).toBeOnTheScreen();
    expect(screen.getByTestId('pantry-counts')).toHaveTextContent('1 in the pantry · 0 expiring this week · 0 expired');
  });

  it('shows at-risk sections with reasons, the cook-first card and quick actions', async () => {
    const spinach = ingredientRow({ name: 'Spinach', key: 'spinach', expiry_date: '2027-01-03' });
    mockIngredients.mockReturnValue(
      queryResult({
        data: [
          ingredientRow({ name: 'Milk', expiry_date: '2026-12-31', unit: 'ml', quantity: 1000, quantity_remaining: 1000 }),
          spinach,
          ingredientRow({ name: 'Rice', quantity: 1000, quantity_remaining: 300, unit: 'g', updated_at: '2026-12-28T10:00:00' }),
          ingredientRow({ name: 'Carrots', expiry_date: '2027-01-20' }),
        ],
      }),
    );
    mockRecipes.mockReturnValue(queryResult({ data: [recipeRow('Spinach frittata', ['spinach', 'egg'])] }));
    await renderWithProviders(<PantryDashboard today={TODAY} />);

    expect(screen.getByText('3 items need your attention')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Expired' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Use within 2 days' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Partly used' })).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'Forgotten' })).toBeNull();
    expect(screen.getByText('Expired 2 days ago')).toBeOnTheScreen();
    expect(screen.getByText('Expires tomorrow')).toBeOnTheScreen();
    expect(screen.getByText('300 g of 1000 g left, untouched 5 days')).toBeOnTheScreen();
    expect(screen.queryByText('Carrots')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: /Cook this first: Spinach frittata\. Uses Spinach/ }));
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/recipe/[id]', params: { id: 'Spinach frittata' } });

    await fireEvent.press(screen.getByRole('button', { name: /^Spinach, 1 pc, 1 day/ }));
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/ingredient/[id]', params: { id: spinach.id } });

    await fireEvent.press(screen.getByRole('button', { name: 'See all ingredients' }));
    expect(mockPush).toHaveBeenLastCalledWith('/ingredients');
    await fireEvent.press(screen.getByRole('button', { name: 'Add ingredient' }));
    expect(mockPush).toHaveBeenLastCalledWith('/ingredient/new');
  });

  it('hides the cook-first card when recipes fail to load', async () => {
    mockIngredients.mockReturnValue(queryResult({ data: [ingredientRow({ key: 'spinach', expiry_date: '2027-01-03' })] }));
    mockRecipes.mockReturnValue(queryResult({ error: new Error('nope') }));
    await renderWithProviders(<PantryDashboard today={TODAY} />);
    expect(screen.queryByText('Cook this first')).toBeNull();
    expect(screen.getByText('1 item needs your attention')).toBeOnTheScreen();
  });
});
