import { useRouter } from 'expo-router';
import { useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';

import {
  AppText,
  Button,
  Chip,
  EmptyState,
  ErrorState,
  Loading,
  MenuRow,
  Screen,
  ScreenTitle,
  SectionLabel,
  TextField,
  errorMessage,
} from '@/components/ui';
import {
  useDeleteIngredient,
  useIngredient,
  useIngredientEvents,
  useLogIngredientEvent,
  type Ingredient,
} from '@/data';
import { urgency, urgencyLabel, type IngredientEventKind } from '@/domain';
import {
  formatAmount,
  formatDay,
  formatInputAmount,
  formatQuantity,
  isNotFoundError,
  parseAmount,
} from '@/features/ingredient-form/logic';
import { useTheme } from '@/hooks/use-theme';
import { useToday } from '@/hooks/use-today';

import { checkUseAmount, dayOf, eventLabel, quickAmounts, remainingOfTotal } from './logic';

const EDGES = ['left', 'right', 'bottom'] as const;
const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

type Panel = 'none' | 'use' | 'waste' | 'delete';

/** Ingredient detail: what is left, when it expires, its history, and use, waste, edit, delete. */
export function IngredientDetailScreen({ id }: { id: string | undefined }) {
  const router = useRouter();
  const today = useToday();
  const query = useIngredient(id);
  const log = useLogIngredientEvent();
  const remove = useDeleteIngredient();
  const [panel, setPanel] = useState<Panel>('none');
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  // Set synchronously, so a second tap that lands before the busy state renders cannot send a
  // second write (two "use" events would take the amount off twice).
  const inFlight = useRef(false);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  let body: ReactNode;
  if (deleting) {
    body = <Loading label="Deleting" />;
  } else if (query.isPending && query.fetchStatus !== 'idle') {
    body = <Loading label="Loading ingredient" />;
  } else if (!id || isNotFoundError(query.error)) {
    body = (
      <>
        <ScreenTitle>Not found</ScreenTitle>
        <EmptyState
          title="Ingredient not found"
          message="It may have been deleted."
          action={{ label: 'Go back', onPress: goBack }}
        />
      </>
    );
  } else if (query.isError) {
    body = <ErrorState title="Could not load this ingredient" error={query.error} onRetry={() => void query.refetch()} />;
  } else if (query.data) {
    const item = query.data;
    const logEvent = async (kind: IngredientEventKind, amount: number) => {
      if (inFlight.current) return;
      inFlight.current = true;
      setActionError(null);
      try {
        await log.mutateAsync({ id: item.id, kind, amount });
        setPanel('none');
      } catch (e) {
        setActionError(errorMessage(e) ?? 'Could not save. Try again.');
      } finally {
        inFlight.current = false;
      }
    };
    const deleteItem = async () => {
      if (inFlight.current) return;
      inFlight.current = true;
      setActionError(null);
      setDeleting(true);
      try {
        await remove.mutateAsync(item.id);
        goBack();
      } catch (e) {
        setDeleting(false);
        setActionError(errorMessage(e) ?? 'Could not delete. Try again.');
      } finally {
        inFlight.current = false;
      }
    };
    body = (
      <Detail
        item={item}
        today={today}
        panel={panel}
        setPanel={(p) => {
          setActionError(null);
          setPanel(p);
        }}
        busy={log.isPending}
        actionError={actionError}
        onLog={logEvent}
        onDelete={deleteItem}
        onEdit={() => router.push({ pathname: '/ingredient/[id]/edit', params: { id: item.id } })}
        onBack={goBack}
      />
    );
  }

  return <Screen edges={[...EDGES]}>{body}</Screen>;
}

interface DetailProps {
  item: Ingredient;
  today: Date;
  panel: Panel;
  setPanel: (panel: Panel) => void;
  busy: boolean;
  actionError: string | null;
  onLog: (kind: IngredientEventKind, amount: number) => Promise<void>;
  onDelete: () => Promise<void>;
  onEdit: () => void;
  onBack: () => void;
}

function Detail({ item, today, panel, setPanel, busy, actionError, onLog, onDelete, onEdit, onBack }: DetailProps) {
  const t = useTheme();
  const finished = item.status !== 'active';
  const level = urgency(item, today);
  const left = formatQuantity(item.quantity_remaining, item.unit);

  return (
    <>
      <ScreenTitle subtitle={`${capitalise(item.state)} · ${capitalise(item.category)}`}>{item.name}</ScreenTitle>

      <View>
        <SectionLabel>On hand</SectionLabel>
        <MenuRow
          name="Remaining"
          value={remainingOfTotal(item.quantity_remaining, item.quantity, item.unit)}
          testID="detail-remaining"
        />
        <MenuRow
          name="Expires"
          value={item.expiry_date ? formatDay(item.expiry_date, today) : 'No date'}
          urgencyWord={finished ? null : urgencyLabel(item, today)}
          urgency={level}
          testID="detail-expiry"
        />
      </View>

      {finished ? (
        <Card>
          <AppText variant="heading">Finished</AppText>
          <AppText tone="muted">
            {item.status === 'used' ? 'All used' : 'Wasted'}
            {item.finished_at ? ` on ${dayOf(item.finished_at, today)}` : ''}. Nothing left to track.
          </AppText>
          <Button label="Back to pantry" onPress={onBack} />
        </Card>
      ) : panel === 'use' ? (
        <UseSomePanel item={item} busy={busy} onConfirm={(amount) => onLog('use', amount)} onCancel={() => setPanel('none')} />
      ) : panel === 'waste' ? (
        <Card>
          <AppText variant="bodyStrong">Mark the remaining {left} as wasted?</AppText>
          <AppText tone="muted">This finishes the item.</AppText>
          <Button
            label="Mark wasted"
            variant="danger"
            loading={busy}
            onPress={() => void onLog('waste', item.quantity_remaining)}
          />
          <Button label="Cancel" variant="quiet" onPress={() => setPanel('none')} />
        </Card>
      ) : (
        <View style={{ gap: t.spacing.sm }}>
          <SectionLabel>Actions</SectionLabel>
          <Button label="Use some" onPress={() => setPanel('use')} />
          <Button
            label="Mark all used"
            variant="quiet"
            loading={busy}
            accessibilityLabel={`Mark all used, ${left}`}
            onPress={() => void onLog('use', item.quantity_remaining)}
          />
          <Button label="Mark wasted" variant="danger" onPress={() => setPanel('waste')} />
          <Button label="Edit" variant="quiet" onPress={onEdit} />
        </View>
      )}

      {actionError ? (
        <AppText tone="expired" accessibilityRole="alert">
          {actionError}
        </AppText>
      ) : null}

      <History item={item} today={today} />

      {panel === 'delete' ? (
        <Card>
          <AppText variant="bodyStrong">Delete {item.name} and its history?</AppText>
          <AppText tone="muted">This cannot be undone. To record that you ate or binned it, use the actions above.</AppText>
          <Button label="Delete" variant="danger" onPress={() => void onDelete()} />
          <Button label="Cancel" variant="quiet" onPress={() => setPanel('none')} />
        </Card>
      ) : (
        <Button label="Delete" variant="danger" onPress={() => setPanel('delete')} />
      )}
    </>
  );
}

function Card({ children }: { children: ReactNode }) {
  const t = useTheme();
  return (
    <View
      style={{
        gap: t.spacing.md,
        padding: t.spacing.lg,
        backgroundColor: t.colors.card,
        borderWidth: t.hairline,
        borderColor: t.colors.rule,
        borderRadius: t.radius,
      }}>
      {children}
    </View>
  );
}

function UseSomePanel({
  item,
  busy,
  onConfirm,
  onCancel,
}: {
  item: Ingredient;
  busy: boolean;
  onConfirm: (amount: number) => Promise<void>;
  onCancel: () => void;
}) {
  const t = useTheme();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const current = parseAmount(text);

  const confirm = () => {
    const check = checkUseAmount(text, item.quantity_remaining, item.unit);
    if (!check.ok) {
      setError(check.error);
      return;
    }
    setError(null);
    void onConfirm(check.amount);
  };

  return (
    <Card>
      <AppText variant="bodyStrong">How much did you use?</AppText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: t.spacing.sm }}>
        {quickAmounts(item.quantity_remaining).map((c) => (
          <Chip
            key={c.label}
            label={`${c.label} (${formatAmount(c.amount)})`}
            accessibilityLabel={`${c.label}, ${formatQuantity(c.amount, item.unit)}`}
            selected={current === c.amount}
            onPress={() => {
              setError(null);
              setText(formatInputAmount(c.amount));
            }}
          />
        ))}
      </View>
      <TextField
        label={`Amount (${item.unit})`}
        value={text}
        onChangeText={(v) => {
          setError(null);
          setText(v);
        }}
        keyboardType="decimal-pad"
        inputMode="decimal"
        placeholder={formatAmount(item.quantity_remaining)}
        hint={`${formatQuantity(item.quantity_remaining, item.unit)} left`}
        error={error ?? undefined}
        onSubmitEditing={confirm}
        testID="use-amount"
      />
      <Button label="Use" onPress={confirm} loading={busy} testID="use-confirm" />
      <Button label="Cancel" variant="quiet" onPress={onCancel} />
    </Card>
  );
}

function History({ item, today }: { item: Ingredient; today: Date }) {
  const t = useTheme();
  const events = useIngredientEvents(item.id);
  let content: ReactNode;
  if (events.isPending) {
    content = <Loading label="Loading history" />;
  } else if (events.isError) {
    content = <ErrorState title="Could not load history" error={events.error} onRetry={() => void events.refetch()} />;
  } else if (events.data.length === 0) {
    content = (
      <AppText tone="muted" style={{ paddingVertical: t.spacing.sm }}>
        Nothing logged yet. Added {dayOf(item.created_at, today)}.
      </AppText>
    );
  } else {
    content = (
      <>
        {events.data.map((e) => (
          <MenuRow key={e.id} name={eventLabel(e.kind, e.amount, item.unit)} value={dayOf(e.created_at, today)} />
        ))}
        <MenuRow name="Added" value={dayOf(item.created_at, today)} />
      </>
    );
  }
  return (
    <View>
      <SectionLabel right={events.data?.length ? String(events.data.length) : undefined}>History</SectionLabel>
      {content}
    </View>
  );
}
