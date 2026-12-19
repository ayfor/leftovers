import path from 'node:path';

import { router } from 'expo-router';
import { act, renderRouter, screen } from 'expo-router/testing-library';

import type { AuthState } from '@/data';

// Swap the real Supabase-backed provider for a controllable one.
let mockAuth: Partial<AuthState> = {};
jest.mock('@/data/auth', () => {
  const actual = jest.requireActual('@/data/auth');
  return {
    ...actual,
    AuthProvider: ({ children }: { children: React.ReactNode }) => (
      <actual.MockAuthProvider value={mockAuth}>{children}</actual.MockAuthProvider>
    ),
  };
});

// The Pantry tab reads data hooks. Stub them so the guard tests never touch the network.
jest.mock('@/data', () => {
  const empty = { data: [], isPending: false, isSuccess: true, isError: false, error: null, refetch: jest.fn() };
  return { ...jest.requireActual('@/data'), useIngredients: () => empty, useRecipes: () => empty };
});

// The route tree from src/app, resolved relative to this file.
const APP_DIR = path.resolve(__dirname, '../app');

describe('route guard', () => {
  it('sends signed-out users to sign-in', async () => {
    mockAuth = { session: null };
    await renderRouter(APP_DIR, { initialUrl: '/' });
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeOnTheScreen();
    expect(screen).toHavePathname('/sign-in');
  });

  it('shows the pantry tab to signed-in users', async () => {
    mockAuth = { session: { user: { id: 'u1' } } as AuthState['session'] };
    await renderRouter(APP_DIR, { initialUrl: '/' });
    expect(await screen.findByRole('header', { name: 'Pantry' })).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: 'Settings' })).toBeOnTheScreen();
  });

  it('keeps signed-in users out of the auth screens', async () => {
    mockAuth = { session: { user: { id: 'u1' } } as AuthState['session'] };
    await renderRouter(APP_DIR, { initialUrl: '/sign-in' });
    expect(await screen.findByRole('header', { name: 'Pantry' })).toBeOnTheScreen();
  });
});

describe('deep links into the stack', () => {
  it('opens /ingredient/new with the tabs underneath, so Cancel and back return to the Pantry', async () => {
    mockAuth = { session: { user: { id: 'u1' } } as AuthState['session'] };
    await renderRouter(APP_DIR, { initialUrl: '/ingredient/new' });
    expect(await screen.findByRole('header', { name: 'Add ingredient' })).toBeOnTheScreen();
    expect(router.canGoBack()).toBe(true);
    await act(async () => router.back());
    expect(await screen.findByRole('header', { name: 'Pantry' })).toBeOnTheScreen();
    expect(screen).toHavePathname('/');
  });
});
