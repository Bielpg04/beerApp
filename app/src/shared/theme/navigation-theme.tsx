import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { useMemo, type ReactNode } from 'react';

import { fonts } from './tokens';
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
      fonts: {
        regular: { fontFamily: fonts.body, fontWeight: 'normal' as const },
        medium: { fontFamily: fonts.bodyMedium, fontWeight: 'normal' as const },
        bold: { fontFamily: fonts.bodySemiBold, fontWeight: 'normal' as const },
        heavy: { fontFamily: fonts.bodyBold, fontWeight: 'normal' as const },
      },
    };
  }, [colors, dark]);
  return <ThemeProvider value={value}>{children}</ThemeProvider>;
}
