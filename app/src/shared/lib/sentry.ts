import * as Sentry from '@sentry/react-native';

/**
 * Crash reports (US-1502). Only with EXPO_PUBLIC_SENTRY_DSN set (per EAS environment); without
 * it nothing is sent. No personal data: no IPs, cookies or user details.
 */
export function initSentry(dsn: string | undefined = process.env.EXPO_PUBLIC_SENTRY_DSN): boolean {
  if (!dsn) return false;
  Sentry.init({
    dsn,
    sendDefaultPii: false,
    tracesSampleRate: 0,
    enabled: !__DEV__,
  });
  return true;
}
