import path from 'node:path';

import { renderRouter, screen } from 'expo-router/testing-library';

import type { AuthState } from '@/data';

jest.mock('@/data/auth', () => {
  const actual = jest.requireActual('@/data/auth');
  return {
    ...actual,
    AuthProvider: ({ children }: { children: React.ReactNode }) => (
      <actual.MockAuthProvider value={{ session: { user: { id: 'u1' } } as AuthState['session'] }}>
        {children}
      </actual.MockAuthProvider>
    ),
  };
});

const APP_DIR = path.resolve(__dirname, '../../../app');

describe('/ingredient/new route', () => {
  it('renders the add form for a signed-in user', async () => {
    await renderRouter(APP_DIR, { initialUrl: '/ingredient/new' });
    expect(await screen.findByRole('header', { name: 'Add ingredient' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Name')).toBeOnTheScreen();
    expect(screen).toHavePathname('/ingredient/new');
  });
});
