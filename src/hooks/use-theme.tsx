import { createContext, useContext, useMemo, type ReactNode } from 'react';

import { makeTheme, type ColorScheme, type Theme } from '@/constants/theme';

import { useColorScheme } from './use-color-scheme';

const ThemeOverrideContext = createContext<ColorScheme | null>(null);

/** Forces a colour scheme for a subtree (tests, previews). Without it, the system scheme wins. */
export function ThemeSchemeProvider({ scheme, children }: { scheme: ColorScheme; children: ReactNode }) {
  return <ThemeOverrideContext.Provider value={scheme}>{children}</ThemeOverrideContext.Provider>;
}

/** Current design tokens for the active colour scheme. */
export function useTheme(): Theme {
  const override = useContext(ThemeOverrideContext);
  const system = useColorScheme();
  const scheme: ColorScheme = override ?? (system === 'dark' ? 'dark' : 'light');
  return useMemo(() => makeTheme(scheme), [scheme]);
}
