import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';

import { useTranslation } from '@/shared/i18n';
import { Button, Input, Screen, Text } from '@/shared/ui';

import { sendEmailCode, signInWithPassword } from '../api/email';
import { SocialButtons } from '../components/social-buttons';
import { authErrorKey, type AuthErrorKey } from '../lib/auth-error';
import { emailSchema } from '../lib/schemas';

const formSchema = z.object({ email: emailSchema, password: z.string() });
type Form = z.infer<typeof formSchema>;

export function LoginScreen() {
  const { t } = useTranslation();
  const [error, setError] = useState<AuthErrorKey | null>(null);
  const [withPassword, setWithPassword] = useState(false);
  const { control, handleSubmit, formState, setValue } = useForm<z.input<typeof formSchema>, unknown, Form>({
    resolver: zodResolver(formSchema),
    defaultValues: { email: '', password: '' },
  });

  const submitForm = handleSubmit(async ({ email, password }) => {
    setError(null);
    try {
      if (withPassword) {
        await signInWithPassword(email, password);
        return; // the root layout redirects once the session changes
      }
      await sendEmailCode(email);
      router.push({ pathname: '/verify', params: { email } });
    } catch (e) {
      setError(authErrorKey(e));
    }
  });
  const onSubmit = () => void submitForm();
  const togglePassword = () => {
    setError(null);
    setValue('password', '');
    setWithPassword((on) => !on);
  };

  return (
    <Screen style={{ justifyContent: 'center' }}>
      <Text variant="title" accessibilityRole="header">
        {t('auth.login.title')}
      </Text>
      <Text muted>{t('auth.login.subtitle')}</Text>
      <SocialButtons />
      <Controller
        control={control}
        name="email"
        render={({ field }) => (
          <Input
            label={t('auth.login.emailLabel')}
            placeholder={t('auth.login.emailPlaceholder')}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            returnKeyType="send"
            onSubmitEditing={onSubmit}
            error={
              formState.errors.email
                ? t('auth.errors.invalidEmail')
                : error && !withPassword
                  ? t(error)
                  : undefined
            }
          />
        )}
      />
      {withPassword ? (
        <Controller
          control={control}
          name="password"
          render={({ field }) => (
            <Input
              label={t('auth.login.passwordLabel')}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              secureTextEntry
              autoCapitalize="none"
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={onSubmit}
              error={error ? t(error) : undefined}
            />
          )}
        />
      ) : null}
      <Button
        title={t(withPassword ? 'auth.login.submitPassword' : 'auth.login.submit')}
        onPress={onSubmit}
        loading={formState.isSubmitting}
      />
      <Button
        variant="ghost"
        title={t(withPassword ? 'auth.login.useCode' : 'auth.login.usePassword')}
        disabled={formState.isSubmitting}
        onPress={togglePassword}
      />
    </Screen>
  );
}
