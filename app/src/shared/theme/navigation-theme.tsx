import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { useMemo, type ReactNode } from 'react';

import { useTheme } from './use-theme';

/** Gives native headers and the space behind screens our colours; the router's own are always light. */
export function NavigationTheme({ children }: { children: ReactNode }) {
  const { colors, dark } = useTheme();
  const value = useMemo(() => {
    const base = dark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        // The back button: amber wouldn't have enough contrast on a light header.
        primary: colors.text,
        background: colors.background,
        card: colors.surface,
        text: colors.text,
        border: colors.border,
        notification: colors.danger,
      },
    };
  }, [colors, dark]);
  return <ThemeProvider value={value}>{children}</ThemeProvider>;
}
