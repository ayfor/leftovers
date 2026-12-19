import { QueryClient } from '@tanstack/react-query';
import { render, type RenderOptions } from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { ColorScheme } from '@/constants/theme';
import { MockAuthProvider, QueryProvider, type AuthState } from '@/data';
import { ThemeSchemeProvider } from '@/hooks/use-theme';

export interface RenderWithProvidersOptions extends Omit<RenderOptions, 'wrapper'> {
  scheme?: ColorScheme;
  queryClient?: QueryClient;
  /** Auth state for components that call useAuth(). Signed out by default. */
  auth?: Partial<AuthState>;
}

const SAFE_AREA_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

/** A QueryClient for tests: no retries, no cache sharing between tests. */
export function makeTestQueryClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } } });
}

/**
 * Renders inside theme, QueryClient, mock auth and safe-area providers. Mock data hooks in the
 * test (jest.mock('@/data', ...)) or seed `queryClient` with setQueryData for screens that query.
 */
export async function renderWithProviders(ui: ReactElement, options: RenderWithProvidersOptions = {}) {
  const { scheme = 'light', queryClient = makeTestQueryClient(), auth, ...rest } = options;
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>
        <QueryProvider client={queryClient}>
          <MockAuthProvider value={auth}>
            <ThemeSchemeProvider scheme={scheme}>{children}</ThemeSchemeProvider>
          </MockAuthProvider>
        </QueryProvider>
      </SafeAreaProvider>
    );
  }
  const result = await render(ui, { wrapper: Wrapper, ...rest });
  return { queryClient, ...result };
}

export * from '@testing-library/react-native';
