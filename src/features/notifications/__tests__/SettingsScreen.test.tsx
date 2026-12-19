import { Linking } from 'react-native';

import { useIngredients } from '@/data';
import { fireEvent, renderWithProviders, screen, waitFor } from '@/test/render';

import { notificationsAdapter } from '../adapter';
import { useNotificationPrefs } from '../prefs';
import { BLOCKED_HELP, SettingsScreen } from '../SettingsScreen';

import { createFakeAdapter, type FakeAdapter } from './fake-adapter';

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

const user = { id: 'u1', email: 'cook@example.com' } as never;

function inDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function resetFake(overrides: Parameters<typeof createFakeAdapter>[0] = {}) {
  Object.assign(fake, createFakeAdapter(overrides));
}

beforeEach(() => {
  resetFake();
  useNotificationPrefs.setState({ enabled: false, hydrated: true, permission: null });
  mockUseIngredients.mockReturnValue({ data: [], isPending: false, error: null, refetch: jest.fn() });
});

describe('SettingsScreen', () => {
  it('shows the account, version and an off toggle', async () => {
    await renderWithProviders(<SettingsScreen />, { auth: { user } });
    expect(screen.getByText('cook@example.com')).toBeOnTheScreen();
    expect(screen.getByText(/Leftovers version/)).toBeOnTheScreen();
    expect(screen.getByRole('switch', { name: 'Expiry reminders' })).toHaveProp('value', false);
    expect(screen.getByText('Nothing scheduled')).toBeOnTheScreen();
  });

  it('asks for permission when turned on and shows the next reminder', async () => {
    resetFake({ permission: { status: 'undetermined', canAskAgain: true } });
    mockUseIngredients.mockReturnValue({
      data: [
        { id: '1', name: 'Milk', status: 'active', expiry_date: inDays(4) },
        { id: '2', name: 'Cream', status: 'active', expiry_date: inDays(4) },
      ],
      isPending: false,
      error: null,
      refetch: jest.fn(),
    });
    await renderWithProviders(<SettingsScreen />, { auth: { user } });
    await fireEvent(screen.getByRole('switch', { name: 'Expiry reminders' }), 'valueChange', true);
    await waitFor(() => expect(fake.requestPermission).toHaveBeenCalled());
    expect(useNotificationPrefs.getState().enabled).toBe(true);
    expect(await screen.findByText(/^Next: 2 items expire in 2 days, .* 09:00$/)).toBeOnTheScreen();
  });

  it('explains how to enable notifications when they were denied', async () => {
    resetFake({ permission: { status: 'denied', canAskAgain: false } });
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    await renderWithProviders(<SettingsScreen />, { auth: { user } });
    await fireEvent(screen.getByRole('switch', { name: 'Expiry reminders' }), 'valueChange', true);
    expect(await screen.findByText(BLOCKED_HELP)).toBeOnTheScreen();
    expect(fake.requestPermission).not.toHaveBeenCalled();
    expect(useNotificationPrefs.getState().enabled).toBe(false);
    await fireEvent.press(screen.getByRole('button', { name: 'Open system settings' }));
    expect(openSettings).toHaveBeenCalled();
  });

  it('turns off and stays off', async () => {
    useNotificationPrefs.setState({ enabled: true, permission: { status: 'granted', canAskAgain: true } });
    await renderWithProviders(<SettingsScreen />, { auth: { user } });
    const toggle = screen.getByRole('switch', { name: 'Expiry reminders' });
    expect(toggle).toHaveProp('value', true);
    await fireEvent(toggle, 'valueChange', false);
    expect(useNotificationPrefs.getState().enabled).toBe(false);
  });

  it('shows loading and error states for the next reminder', async () => {
    useNotificationPrefs.setState({ enabled: true, permission: { status: 'granted', canAskAgain: true } });
    mockUseIngredients.mockReturnValue({ data: undefined, isPending: true, error: null, refetch: jest.fn() });
    const view = await renderWithProviders(<SettingsScreen />, { auth: { user } });
    expect(screen.getByText('Checking your pantry...')).toBeOnTheScreen();

    const refetch = jest.fn();
    mockUseIngredients.mockReturnValue({ data: undefined, isPending: false, error: new Error('offline'), refetch });
    await view.rerender(<SettingsScreen />);
    expect(screen.getByText('Could not check reminders')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(refetch).toHaveBeenCalled();
  });

  it('cancels our reminders, then signs out', async () => {
    const signOut = jest.fn().mockResolvedValue(undefined);
    fake.pending.set('expiry-2099-01-01', { id: 'expiry-2099-01-01', fingerprint: 'x', title: '', body: '', date: new Date() });
    fake.pending.set('dentist', { id: 'dentist', fingerprint: null, title: '', body: '', date: new Date() });
    await renderWithProviders(<SettingsScreen />, { auth: { user, signOut }, scheme: 'dark' });
    await fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
    await waitFor(() => expect(signOut).toHaveBeenCalled());
    expect([...fake.pending.keys()]).toEqual(['dentist']);
  });

  it('says notifications are phone-only on web', async () => {
    resetFake({ supported: false });
    await renderWithProviders(<SettingsScreen />, { auth: { user } });
    expect(screen.getByText(/work on the phone app only/)).toBeOnTheScreen();
    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeOnTheScreen();
  });
});
