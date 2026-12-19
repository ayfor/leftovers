import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';

export function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: 30_000, retry: 1 },
      mutations: { retry: 0 },
    },
  });
}

/** Provides React Query. Pass `client` in tests to control it. */
export function QueryProvider({ children, client }: { children: ReactNode; client?: QueryClient }) {
  const [fallback] = useState(makeQueryClient);
  return <QueryClientProvider client={client ?? fallback}>{children}</QueryClientProvider>;
}

/** Query keys. Invalidate a prefix (for example queryKeys.ingredients.all) to refresh lists and details. */
export const queryKeys = {
  ingredients: {
    all: ['ingredients'] as const,
    list: (status: string) => ['ingredients', 'list', status] as const,
    detail: (id: string) => ['ingredients', 'detail', id] as const,
    events: (id: string) => ['ingredients', 'events', id] as const,
  },
  recipes: {
    all: ['recipes'] as const,
    list: () => ['recipes', 'list'] as const,
    detail: (id: string) => ['recipes', 'detail', id] as const,
  },
  groceryLists: {
    all: ['grocery-lists'] as const,
    list: () => ['grocery-lists', 'list'] as const,
    detail: (id: string) => ['grocery-lists', 'detail', id] as const,
  },
};
