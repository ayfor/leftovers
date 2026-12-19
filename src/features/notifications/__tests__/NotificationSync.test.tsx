import { act } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { useIngredients } from '@/data';
import { renderWithProviders, waitFor } from '@/test/render';

import { notificationsAdapter } from '../adapter';
import { NotificationSync } from '../NotificationSync';
import { useNotificationPrefs } from '../prefs';

import { createFakeAdapter, type FakeAdapter } from './fake-adapter';

const mockNavigate = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ navigate: mockNavigate }) }));

jest.mock('../adapter', () => ({
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories must be synchronous
  notificationsAdapter: require('./fake-adapter').createFakeAdapter(),
}));

jest.mock('@/data', () => ({
  ...jest.requireActual('@/data'),
  useIngredients: jest.fn(),
}));

const fake = notificationsAdapter as FakeAdapter;
const mockUseIngredients = useIngredients as jest.Mock;

function inDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

let appStateListener: ((s: AppStateStatus) => void) | null = null;

beforeEach(() => {
  Object.assign(fake, createFakeAdapter());
  mockNavigate.mockReset();
  mockUseIngredients.mockClear();
  useNotificationPrefs.setState({ enabled: true, hydrated: true, permission: null });
  mockUseIngredients.mockReturnValue({ data: [{ id: '1', name: 'Milk', status: 'active', expiry_date: inDays(5) }] });
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    appStateListener = listener as (s: AppStateStatus) => void;
    return { remove: () => (appStateListener = null) } as ReturnType<typeof AppState.addEventListener>;
  });
});

afterEach(() => jest.restoreAllMocks());

describe('NotificationSync', () => {
  it('schedules the pantry plan and re-syncs when the pantry changes', async () => {
    const view = await renderWithProviders(<NotificationSync />);
    await waitFor(() => expect(fake.pending.size).toBe(2));
    expect([...fake.pending.keys()].sort()).toEqual([`expiry-${inDays(3)}`, `expiry-${inDays(5)}`]);

    mockUseIngredients.mockReturnValue({ data: [] });
    await view.rerender(<NotificationSync />);
    await waitFor(() => expect(fake.pending.size).toBe(0));
  });

  it('re-syncs and re-reads permission when the app returns to the foreground', async () => {
    await renderWithProviders(<NotificationSync />);
    await waitFor(() => expect(fake.pending.size).toBe(2));
    fake.pending.clear();
    const permissionReads = (fake.getPermission as jest.Mock).mock.calls.length;
    await act(async () => appStateListener?.('active'));
    await waitFor(() => expect(fake.pending.size).toBe(2));
    expect((fake.getPermission as jest.Mock).mock.calls.length).toBeGreaterThan(permissionReads);
  });

  it('cancels ours when notifications are turned off', async () => {
    await renderWithProviders(<NotificationSync />);
    await waitFor(() => expect(fake.pending.size).toBe(2));
    await act(async () => useNotificationPrefs.setState({ enabled: false }));
    await waitFor(() => expect(fake.pending.size).toBe(0));
  });

  it('cancels ours when unmounted (signed out)', async () => {
    const view = await renderWithProviders(<NotificationSync />);
    await waitFor(() => expect(fake.pending.size).toBe(2));
    await act(async () => view.unmount());
    await waitFor(() => expect(fake.pending.size).toBe(0));
  });

  it('opens the Pantry dashboard when one of our reminders is tapped', async () => {
    await renderWithProviders(<NotificationSync />);
    await act(async () => fake.tap('dentist'));
    expect(mockNavigate).not.toHaveBeenCalled();
    await act(async () => fake.tap(`expiry-${inDays(3)}`));
    expect(mockNavigate).toHaveBeenCalledWith('/');
  });

  it('does nothing on web', async () => {
    Object.assign(fake, createFakeAdapter({ supported: false }));
    await renderWithProviders(<NotificationSync />);
    expect(fake.onTap).not.toHaveBeenCalled();
    expect(fake.getScheduled).not.toHaveBeenCalled();
    expect(mockUseIngredients).not.toHaveBeenCalled();
  });
});
