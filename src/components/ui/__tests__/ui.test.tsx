import { colors } from '@/constants/theme';
import { fireEvent, renderWithProviders, screen } from '@/test/render';

import { Button, EmptyState, ErrorState, MenuRow, ScreenTitle, Select, TextField, UrgencyBadge } from '..';

describe('ScreenTitle', () => {
  it('renders the title as a header with the highlighter bar', async () => {
    await renderWithProviders(<ScreenTitle subtitle="3 items">Pantry</ScreenTitle>);
    expect(screen.getByRole('header', { name: 'Pantry' })).toBeOnTheScreen();
    expect(screen.getByText('3 items')).toBeOnTheScreen();
    expect(screen.getByTestId('screen-title-highlight')).toHaveStyle({ backgroundColor: colors.light.accent });
  });
});

describe('MenuRow', () => {
  it('shows name, value and a coloured urgency word, and is pressable', async () => {
    const onPress = jest.fn();
    await renderWithProviders(
      <MenuRow name="Milk" value="1 l" urgencyWord="2 days" urgency="urgent" onPress={onPress} />,
      { scheme: 'dark' },
    );
    expect(screen.getByText('2 days')).toHaveStyle({ color: colors.dark.urgent });
    await fireEvent.press(screen.getByRole('button', { name: 'Milk, 1 l, 2 days' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('is static without onPress', async () => {
    await renderWithProviders(<MenuRow name="Rice" />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('Rice')).toBeOnTheScreen();
  });
});

describe('Button', () => {
  it('calls onPress, and not when disabled or loading', async () => {
    const onPress = jest.fn();
    const { rerender } = await renderWithProviders(<Button label="Save" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(onPress).toHaveBeenCalledTimes(1);
    await rerender(<Button label="Save" onPress={onPress} loading />);
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });
});

describe('TextField', () => {
  it('is labelled and shows errors', async () => {
    const onChangeText = jest.fn();
    await renderWithProviders(<TextField label="Name" value="" onChangeText={onChangeText} error="Required" />);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Kale');
    expect(onChangeText).toHaveBeenCalledWith('Kale');
    expect(screen.getByText('Required')).toBeOnTheScreen();
  });
});

describe('Select', () => {
  it('marks the selected option and reports changes', async () => {
    const onChange = jest.fn();
    await renderWithProviders(
      <Select
        label="Unit"
        value="g"
        onChange={onChange}
        options={[
          { value: 'g', label: 'g' },
          { value: 'kg', label: 'kg' },
        ]}
      />,
    );
    expect(screen.getByRole('button', { name: 'g' })).toBeSelected();
    await fireEvent.press(screen.getByRole('button', { name: 'kg' }));
    expect(onChange).toHaveBeenCalledWith('kg');
  });
});

describe('UrgencyBadge', () => {
  it('always pairs colour with a word', async () => {
    await renderWithProviders(<UrgencyBadge urgency="expired" label="expired" />);
    expect(screen.getByLabelText('Expiry: expired')).toBeOnTheScreen();
  });

  it('renders nothing for no expiry and no label', async () => {
    await renderWithProviders(<UrgencyBadge urgency="none" label={null} />);
    expect(screen.queryByLabelText(/Expiry/)).toBeNull();
  });
});

describe('EmptyState and ErrorState', () => {
  it('renders the empty action', async () => {
    const onPress = jest.fn();
    await renderWithProviders(<EmptyState title="Nothing here" message="Add one" action={{ label: 'Add', onPress }} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Add' }));
    expect(onPress).toHaveBeenCalled();
  });

  it('shows the error message and retries', async () => {
    const onRetry = jest.fn();
    await renderWithProviders(<ErrorState error={new Error('Network down')} onRetry={onRetry} />);
    expect(screen.getByText('Network down')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalled();
  });
});
