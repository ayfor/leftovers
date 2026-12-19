import { addDays, toISODate } from '@/domain';
import { fireEvent, renderWithProviders, screen, waitFor } from '@/test/render';

import { IngredientDetailScreen } from '../IngredientDetailScreen';

const mockRouter = { replace: jest.fn(), back: jest.fn(), push: jest.fn(), canGoBack: jest.fn(() => true) };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));

const mockLog = jest.fn();
const mockDelete = jest.fn();
const mockUseIngredient = jest.fn();
const mockUseEvents = jest.fn();
jest.mock('@/data', () => ({
  ...jest.requireActual('@/data'),
  useIngredient: (id: string | undefined) => mockUseIngredient(id),
  useIngredientEvents: (id: string | undefined) => mockUseEvents(id),
  useLogIngredientEvent: () => ({ mutateAsync: mockLog, isPending: false }),
  useDeleteIngredient: () => ({ mutateAsync: mockDelete, isPending: false }),
}));

const today = toISODate(new Date());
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
  expiry_date: addDays(today, 2),
  status: 'active',
  created_at: `${today}T10:00:00`,
  updated_at: `${today}T10:00:00`,
  finished_at: null,
};
const useEvent = { id: 'e1', ingredient_id: 'abc', user_id: 'u1', kind: 'use', amount: 200, created_at: `${today}T12:00:00` };

const ok = (data: unknown) => ({ data, isPending: false, isError: false, error: null, fetchStatus: 'idle', refetch: jest.fn() });
const failed = (error: unknown) => ({ data: undefined, isPending: false, isError: true, error, fetchStatus: 'idle', refetch: jest.fn() });

beforeEach(() => {
  jest.clearAllMocks();
  mockUseEvents.mockReturnValue(ok([useEvent]));
  mockLog.mockResolvedValue(rice);
  mockDelete.mockResolvedValue(undefined);
});

describe('IngredientDetailScreen', () => {
  it('shows loading', async () => {
    mockUseIngredient.mockReturnValue({ data: undefined, isPending: true, isError: false, fetchStatus: 'fetching' });
    await renderWithProviders(<IngredientDetailScreen id="abc" />);
    expect(screen.getByLabelText('Loading ingredient')).toBeOnTheScreen();
  });

  it('handles a missing ingredient', async () => {
    mockUseIngredient.mockReturnValue(failed({ code: 'PGRST116', message: 'no rows' }));
    await renderWithProviders(<IngredientDetailScreen id="gone" />);
    expect(screen.getByText('Ingredient not found')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Go back' }));
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('shows a load error with retry', async () => {
    const q = failed(new Error('Network down'));
    mockUseIngredient.mockReturnValue(q);
    await renderWithProviders(<IngredientDetailScreen id="abc" />);
    expect(screen.getByText('Network down')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(q.refetch).toHaveBeenCalled();
  });

  it('shows what is left, urgency as a word, and history', async () => {
    mockUseIngredient.mockReturnValue(ok(rice));
    await renderWithProviders(<IngredientDetailScreen id="abc" />);
    expect(screen.getByRole('header', { name: 'Rice' })).toBeOnTheScreen();
    expect(screen.getByText('Cooked · Grain')).toBeOnTheScreen();
    expect(screen.getByText('300 of 500 g')).toBeOnTheScreen();
    expect(screen.getByText('2 days')).toBeOnTheScreen();
    expect(screen.getByText('Used 200 g')).toBeOnTheScreen();
  });

  it('uses some with a quick choice, and rejects too much', async () => {
    mockUseIngredient.mockReturnValue(ok(rice));
    await renderWithProviders(<IngredientDetailScreen id="abc" />);
    await fireEvent.press(screen.getByRole('button', { name: 'Use some' }));
    await fireEvent.changeText(screen.getByLabelText('Amount (g)'), '400');
    await fireEvent.press(screen.getByRole('button', { name: 'Use' }));
    expect(screen.getByText('Only 300 g left')).toBeOnTheScreen();
    expect(mockLog).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Half, 150 g' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Use' }));
    await waitFor(() => expect(mockLog).toHaveBeenCalledWith({ id: 'abc', kind: 'use', amount: 150 }));
  });

  it('marks all used without a confirm', async () => {
    mockUseIngredient.mockReturnValue(ok(rice));
    await renderWithProviders(<IngredientDetailScreen id="abc" />);
    await fireEvent.press(screen.getByRole('button', { name: 'Mark all used, 300 g' }));
    await waitFor(() => expect(mockLog).toHaveBeenCalledWith({ id: 'abc', kind: 'use', amount: 300 }));
  });

  it('sends one write when an action is tapped twice before it finishes', async () => {
    mockUseIngredient.mockReturnValue(ok(rice));
    let finish: (v: unknown) => void = () => undefined;
    mockLog.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await renderWithProviders(<IngredientDetailScreen id="abc" />);
    const button = screen.getByRole('button', { name: 'Mark all used, 300 g' });
    await fireEvent.press(button);
    await fireEvent.press(button);
    expect(mockLog).toHaveBeenCalledTimes(1);
    finish(rice);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Use some' })).toBeOnTheScreen());
  });

  it('fills quick choices at stored precision, so All finishes an odd amount', async () => {
    mockUseIngredient.mockReturnValue(ok({ ...rice, quantity: 1, quantity_remaining: 0.4375, unit: 'pc' }));
    await renderWithProviders(<IngredientDetailScreen id="abc" />);
    await fireEvent.press(screen.getByRole('button', { name: 'Use some' }));
    await fireEvent.press(screen.getByRole('button', { name: 'All, 0.44 pc' }));
    expect(screen.getByLabelText('Amount (pc)').props.value).toBe('0.4375');
    await fireEvent.press(screen.getByRole('button', { name: 'Use' }));
    await waitFor(() => expect(mockLog).toHaveBeenCalledWith({ id: 'abc', kind: 'use', amount: 0.4375 }));
  });

  it('confirms before marking the rest wasted', async () => {
    mockUseIngredient.mockReturnValue(ok(rice));
    await renderWithProviders(<IngredientDetailScreen id="abc" />);
    await fireEvent.press(screen.getByRole('button', { name: 'Mark wasted' }));
    expect(screen.getByText('Mark the remaining 300 g as wasted?')).toBeOnTheScreen();
    expect(mockLog).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Mark wasted' }));
    await waitFor(() => expect(mockLog).toHaveBeenCalledWith({ id: 'abc', kind: 'waste', amount: 300 }));
  });

  it('shows an error when logging fails', async () => {
    mockUseIngredient.mockReturnValue(ok(rice));
    mockLog.mockRejectedValue(new Error('offline'));
    await renderWithProviders(<IngredientDetailScreen id="abc" />);
    await fireEvent.press(screen.getByRole('button', { name: 'Mark all used, 300 g' }));
    expect(await screen.findByText('offline')).toBeOnTheScreen();
  });

  it('confirms before deleting, then goes back', async () => {
    mockUseIngredient.mockReturnValue(ok(rice));
    await renderWithProviders(<IngredientDetailScreen id="abc" />);
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
    expect(screen.getByText('Delete Rice and its history?')).toBeOnTheScreen();
    expect(mockDelete).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(mockDelete).toHaveBeenCalledWith('abc'));
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('opens the edit screen', async () => {
    mockUseIngredient.mockReturnValue(ok(rice));
    await renderWithProviders(<IngredientDetailScreen id="abc" />);
    await fireEvent.press(screen.getByRole('button', { name: 'Edit' }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/ingredient/[id]/edit', params: { id: 'abc' } });
  });

  it('says when an item is finished and offers the way back', async () => {
    mockUseIngredient.mockReturnValue(
      ok({ ...rice, quantity_remaining: 0, status: 'used', finished_at: `${today}T13:00:00` }),
    );
    mockRouter.canGoBack.mockReturnValue(false);
    await renderWithProviders(<IngredientDetailScreen id="abc" />, { scheme: 'dark' });
    expect(screen.getByText('Finished')).toBeOnTheScreen();
    expect(screen.getByText(/^All used on .+\. Nothing left to track\.$/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Use some' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Back to pantry' }));
    expect(mockRouter.replace).toHaveBeenCalledWith('/');
  });

  it('shows empty history', async () => {
    mockUseIngredient.mockReturnValue(ok(rice));
    mockUseEvents.mockReturnValue(ok([]));
    await renderWithProviders(<IngredientDetailScreen id="abc" />);
    expect(screen.getByText(/^Nothing logged yet/)).toBeOnTheScreen();
  });

  it('shows failed history', async () => {
    mockUseIngredient.mockReturnValue(ok(rice));
    mockUseEvents.mockReturnValue(failed(new Error('events down')));
    await renderWithProviders(<IngredientDetailScreen id="abc" />);
    expect(screen.getByText('Could not load history')).toBeOnTheScreen();
  });
});
