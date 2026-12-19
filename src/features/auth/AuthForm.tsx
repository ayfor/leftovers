import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';
import { z } from 'zod';

import { AppText, Button, Screen, ScreenTitle, TextField, errorMessage } from '@/components/ui';
import { useAuth } from '@/data';
import { useTheme } from '@/hooks/use-theme';

const schema = z.object({
  email: z.email('Enter a valid email'),
  password: z.string().min(8, 'At least 8 characters'),
});
type Values = z.infer<typeof schema>;

export interface AuthFormProps {
  mode: 'sign-in' | 'sign-up';
}

/** Email and password form shared by the sign-in and sign-up screens. */
export function AuthForm({ mode }: AuthFormProps) {
  const t = useTheme();
  const { signIn, signUp } = useAuth();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } });

  const onSubmit = handleSubmit(async ({ email, password }) => {
    setSubmitError(null);
    setNotice(null);
    try {
      if (mode === 'sign-in') {
        await signIn(email, password);
      } else {
        const { needsConfirmation } = await signUp(email, password);
        if (needsConfirmation) setNotice('Check your email to confirm your account, then sign in.');
      }
      // On success the root layout's guard swaps to the tabs.
    } catch (e) {
      setSubmitError(errorMessage(e) ?? 'Something went wrong');
    }
  });

  const isSignIn = mode === 'sign-in';
  return (
    <Screen edges={['top', 'bottom', 'left', 'right']}>
      <View style={{ gap: t.spacing.xs, marginTop: t.spacing.xxl }}>
        <ScreenTitle subtitle="Use it before you lose it.">Leftovers</ScreenTitle>
      </View>
      <AppText variant="heading">{isSignIn ? 'Sign in' : 'Create an account'}</AppText>
      <Controller
        control={control}
        name="email"
        render={({ field }) => (
          <TextField
            label="Email"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            inputMode="email"
            error={errors.email?.message}
            testID="auth-email"
          />
        )}
      />
      <Controller
        control={control}
        name="password"
        render={({ field }) => (
          <TextField
            label="Password"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            secureTextEntry
            autoComplete={isSignIn ? 'current-password' : 'new-password'}
            error={errors.password?.message}
            onSubmitEditing={() => void onSubmit()}
            testID="auth-password"
          />
        )}
      />
      {submitError ? (
        <AppText tone="expired" accessibilityRole="alert">
          {submitError}
        </AppText>
      ) : null}
      {notice ? <AppText tone="fine">{notice}</AppText> : null}
      <Button
        label={isSignIn ? 'Sign in' : 'Sign up'}
        onPress={() => void onSubmit()}
        loading={isSubmitting}
        testID="auth-submit"
      />
      <Link href={isSignIn ? '/sign-up' : '/sign-in'} replace>
        <AppText tone="muted">{isSignIn ? 'No account yet? Sign up' : 'Have an account? Sign in'}</AppText>
      </Link>
    </Screen>
  );
}
