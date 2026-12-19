import { useRouter } from 'expo-router';
import { useState } from 'react';

import { EmptyState, ErrorState, Loading, Screen, ScreenTitle } from '@/components/ui';
import { useCreateIngredient, useIngredient, useUpdateIngredient } from '@/data';

import { IngredientForm } from './IngredientForm';
import {
  defaultFormValues,
  isNotFoundError,
  toIngredientPatch,
  toNewIngredient,
  usedSoFar,
  valuesFromIngredient,
} from './logic';

// The stack header sits above these screens, so only the side and bottom edges need insets.
const EDGES = ['left', 'right', 'bottom'] as const;

function useGoBack() {
  const router = useRouter();
  return (fallback: () => void) => (router.canGoBack() ? router.back() : fallback());
}

/** Add an ingredient, then open its detail screen. */
export function NewIngredientScreen() {
  const router = useRouter();
  const goBack = useGoBack();
  const [today] = useState(() => new Date());
  const create = useCreateIngredient();
  return (
    <Screen edges={[...EDGES]}>
      <ScreenTitle subtitle="What did you bring home, cook or save?">Add ingredient</ScreenTitle>
      <IngredientForm
        mode="new"
        today={today}
        defaultValues={defaultFormValues(today)}
        onSubmit={async (values) => {
          const created = await create.mutateAsync(toNewIngredient(values));
          router.replace({ pathname: '/ingredient/[id]', params: { id: created.id } });
        }}
        onCancel={() => goBack(() => router.replace('/'))}
      />
    </Screen>
  );
}

/** Edit an ingredient, then go back. Changing the total keeps the used amount and recomputes the remainder. */
export function EditIngredientScreen({ id }: { id: string | undefined }) {
  const router = useRouter();
  const goBack = useGoBack();
  const [today] = useState(() => new Date());
  const query = useIngredient(id);
  const update = useUpdateIngredient();
  const backToDetail = () =>
    goBack(() => (id ? router.replace({ pathname: '/ingredient/[id]', params: { id } }) : router.replace('/')));

  let body;
  if (query.isPending && query.fetchStatus !== 'idle') {
    body = <Loading label="Loading ingredient" />;
  } else if (!id || isNotFoundError(query.error)) {
    body = (
      <EmptyState
        title="Ingredient not found"
        message="It may have been deleted."
        action={{ label: 'Back to pantry', onPress: () => router.replace('/') }}
      />
    );
  } else if (query.isError) {
    body = <ErrorState title="Could not load this ingredient" error={query.error} onRetry={() => void query.refetch()} />;
  } else if (query.data) {
    const item = query.data;
    body = (
      <IngredientForm
        key={item.id}
        mode="edit"
        today={today}
        defaultValues={valuesFromIngredient(item)}
        progress={{ used: usedSoFar(item), active: item.status === 'active' }}
        onSubmit={async (values) => {
          await update.mutateAsync({ id: item.id, patch: toIngredientPatch(values, item) });
          backToDetail();
        }}
        onCancel={backToDetail}
      />
    );
  }

  return (
    <Screen edges={[...EDGES]}>
      <ScreenTitle>Edit ingredient</ScreenTitle>
      {body}
    </Screen>
  );
}
