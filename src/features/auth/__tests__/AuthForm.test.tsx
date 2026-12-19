import { fireEvent, renderWithProviders, screen, waitFor } from '@/test/render';

import { AuthForm } from '../AuthForm';

jest.mock('expo-router', () => ({
  Link: ({ children }: { children: React.ReactNode }) => children,
}));

describe('AuthForm', () => {
  it('validates before calling sign in', async () => {
    const signIn = jest.fn().mockResolvedValue(undefined);
    await renderWithProviders(<AuthForm mode="sign-in" />, { auth: { signIn } });
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Enter a valid email')).toBeOnTheScreen();
    expect(screen.getByText('At least 8 characters')).toBeOnTheScreen();
    expect(signIn).not.toHaveBeenCalled();
  });

  it('signs in with trimmed input and shows server errors', async () => {
    const signIn = jest.fn().mockRejectedValue(new Error('Invalid login credentials'));
    await renderWithProviders(<AuthForm mode="sign-in" />, { auth: { signIn } });
    await fireEvent.changeText(screen.getByLabelText('Email'), 'cook@example.com');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'correct horse');
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(signIn).toHaveBeenCalledWith('cook@example.com', 'correct horse'));
    expect(await screen.findByText('Invalid login credentials')).toBeOnTheScreen();
  });

  it('signs up and tells the user when confirmation is required', async () => {
    const signUp = jest.fn().mockResolvedValue({ needsConfirmation: true });
    await renderWithProviders(<AuthForm mode="sign-up" />, { auth: { signUp } });
    await fireEvent.changeText(screen.getByLabelText('Email'), 'new@example.com');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'long enough');
    await fireEvent.press(screen.getByRole('button', { name: 'Sign up' }));
    expect(await screen.findByText(/Check your email/)).toBeOnTheScreen();
  });
});
