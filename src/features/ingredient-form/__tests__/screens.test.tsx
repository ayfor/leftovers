import { addDays, toISODate } from '@/domain';
import { act } from '@testing-library/react-native';

import { fireEvent, renderWithProviders, screen, waitFor } from '@/test/render';

import { EditIngredientScreen, NewIngredientScreen } from '../screens';

const mockRouter = { replace: jest.fn(), back: jest.fn(), push: jest.fn(), canGoBack: jest.fn(() => true) };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));

const mockCreate = jest.fn();
const mockUpdate = jest.fn();
const mockUseIngredient = jest.fn();
jest.mock('@/data', () => ({
  ...jest.requireActual('@/data'),
  useCreateIngredient: () => ({ mutateAsync: mockCreate }),
  useUpdateIngredient: () => ({ mutateAsync: mockUpdate }),
  useIngredient: (id: string | undefined) => mockUseIngredient(id),
}));

const rice = {
  id: 'abc',
  user_id: 'u1',
  name: 'Rice',
  key: 'rice',
  category: 'grain',
  quantity: 500,
  quantity_remaining: 300,
  unit: 'g',
  state: 'cooked',
  expiry_date: '2027-01-05',
  status: 'active',
  created_at: '2027-01-01T10:00:00Z',
  updated_at: '2027-01-01T10:00:00Z',
  finished_at: null,
};

const loaded = (data: unknown) => ({ data, isPending: false, isError: false, error: null, fetchStatus: 'idle', refetch: jest.fn() });
const failed = (error: unknown) => ({ data: undefined, isPending: false, isError: true, error, fetchStatus: 'idle', refetch: jest.fn() });

beforeEach(() => jest.clearAllMocks());

describe('NewIngredientScreen', () => {
  it('shows inline validation and does not save', async () => {
    await renderWithProviders(<NewIngredientScreen />);
    await fireEvent.changeText(screen.getByLabelText('Quantity'), 'lots');
    await fireEvent.changeText(screen.getByLabelText('Exact date'), '2027-02-30');
    await fireEvent.press(screen.getByRole('button', { name: 'Add ingredient' }));
    expect(await screen.findByText('Give it a name')).toBeOnTheScreen();
    expect(screen.getByText('Enter a number, for example 250')).toBeOnTheScreen();
    expect(screen.getByText('That date does not exist')).toBeOnTheScreen();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('defaults a leftover to three days, saves, and opens the detail', async () => {
    mockCreate.mockResolvedValue({ ...rice, id: 'new-id' });
    const today = toISODate(new Date());
    await renderWithProviders(<NewIngredientScreen />);
    await fireEvent.changeText(screen.getByLabelText('Name'), ' Chilli ');
    await fireEvent.press(screen.getByRole('button', { name: 'Leftover' }));
    expect(screen.getByLabelText('Exact date').props.value).toBe(addDays(today, 3));
    await fireEvent.changeText(screen.getByLabelText('Quantity'), '2');
    await fireEvent.press(screen.getByRole('button', { name: 'l' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Add ingredient' }));
    await waitFor(() =>
      expect(mockCreate).toHaveBeenCalledWith({
        name: 'Chilli',
        category: 'produce',
        quantity: 2,
        unit: 'l',
        state: 'leftover',
        expiry_date: addDays(today, 3),
      }),
    );
    expect(mockRouter.replace).toHaveBeenCalledWith({ pathname: '/ingredient/[id]', params: { id: 'new-id' } });
  });

  it('keeps a date the user picked when the state changes, and allows no date', async () => {
    mockCreate.mockResolvedValue({ ...rice, id: 'x' });
    await renderWithProviders(<NewIngredientScreen />, { scheme: 'dark' });
    await fireEvent.press(screen.getByRole('button', { name: 'Expiry none' }));
    expect(screen.getByText('No expiry date')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Leftover' }));
    expect(screen.getByLabelText('Exact date').props.value).toBe('');
    await fireEvent.press(screen.getByRole('button', { name: 'One day later' }));
    expect(screen.getByLabelText('Exact date').props.value).toBe(addDays(toISODate(new Date()), 1));
  });

  it('shows a save error', async () => {
    mockCreate.mockRejectedValue(new Error('permission denied'));
    await renderWithProviders(<NewIngredientScreen />);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Eggs');
    await fireEvent.press(screen.getByRole('button', { name: 'Add ingredient' }));
    expect(await screen.findByText('permission denied')).toBeOnTheScreen();
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });
});

describe('EditIngredientScreen', () => {
  it('shows loading', async () => {
    mockUseIngredient.mockReturnValue({ data: undefined, isPending: true, isError: false, fetchStatus: 'fetching' });
    await renderWithProviders(<EditIngredientScreen id="abc" />);
    expect(screen.getByLabelText('Loading ingredient')).toBeOnTheScreen();
  });

  it('handles not found', async () => {
    mockUseIngredient.mockReturnValue(failed({ code: 'PGRST116', message: 'no rows' }));
    await renderWithProviders(<EditIngredientScreen id="gone" />);
    expect(screen.getByText('Ingredient not found')).toBeOnTheScreen();
  });

  it('handles load errors', async () => {
    mockUseIngredient.mockReturnValue(failed(new Error('Network down')));
    await renderWithProviders(<EditIngredientScreen id="abc" />);
    expect(screen.getByText('Could not load this ingredient')).toBeOnTheScreen();
    expect(screen.getByText('Network down')).toBeOnTheScreen();
  });

  it('warns that changing the unit does not convert the amount', async () => {
    mockUseIngredient.mockReturnValue(loaded(rice));
    await renderWithProviders(<EditIngredientScreen id="abc" />);
    expect(screen.queryByTestId('unit-warning')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'kg' }));
    expect(screen.getByTestId('unit-warning')).toHaveTextContent(/500 g becomes 500 kg/);
    await fireEvent.press(screen.getByRole('button', { name: 'g' }));
    expect(screen.queryByTestId('unit-warning')).toBeNull();
  });

  it('saves once when Save is tapped twice before it finishes', async () => {
    mockUseIngredient.mockReturnValue(loaded(rice));
    mockUpdate.mockReturnValue(new Promise(() => undefined));
    await renderWithProviders(<EditIngredientScreen id="abc" />);
    const save = screen.getByRole('button', { name: 'Save changes' });
    // Both taps land in one act, before a re-render can disable the button.
    const tap = { nativeEvent: {}, stopPropagation: () => undefined };
    await act(async () => {
      save.props.onClick(tap);
      save.props.onClick(tap);
    });
    await waitFor(() => expect(mockUpdate).toHaveBeenCalled());
    expect(mockUpdate).toHaveBeenCalledTimes(1);
  });

  it('prefills, keeps the used amount on a new total, and goes back', async () => {
    mockUseIngredient.mockReturnValue(loaded(rice));
    mockUpdate.mockResolvedValue(rice);
    await renderWithProviders(<EditIngredientScreen id="abc" />);
    expect(screen.getByLabelText('Name').props.value).toBe('Rice');
    expect(screen.getByLabelText('Exact date').props.value).toBe('2027-01-05');

    await fireEvent.changeText(screen.getByLabelText('Quantity'), '150');
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText(/200 g is already used/)).toBeOnTheScreen();
    expect(mockUpdate).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText('Quantity'), '400');
    expect(screen.getByText('200 g used so far, so 200 g will remain.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(mockUpdate).toHaveBeenCalledWith({
        id: 'abc',
        patch: expect.objectContaining({ quantity: 400, quantity_remaining: 200 }),
      }),
    );
    expect(mockRouter.back).toHaveBeenCalled();
  });
});
