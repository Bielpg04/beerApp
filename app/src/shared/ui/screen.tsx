import { HeaderHeightContext } from 'expo-router/react-navigation';
import { useContext } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View, type ViewProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '@/shared/theme';

export interface ScreenProps extends ViewProps {
  scroll?: boolean;
}

/**
 * Root container for screens: safe area, themed background and standard padding. Keeps the content
 * above the keyboard, and a tap on a button works at once while it is open (it doesn't only close it).
 */
export function Screen({ scroll = false, style, children, ...props }: ScreenProps) {
  const { colors, spacing } = useTheme();
  const headerHeight = useContext(HeaderHeightContext) ?? 0;
  const content = { padding: spacing.lg, gap: spacing.lg };
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: colors.background }}
      edges={headerHeight > 0 ? ['left', 'right'] : ['top', 'left', 'right']}
    >
      <KeyboardAvoidingView
        behavior="padding"
        // On iOS the scroll view adjusts its own insets and brings the focused field into view.
        enabled={!(scroll && Platform.OS === 'ios')}
        keyboardVerticalOffset={headerHeight}
        style={{ flex: 1 }}
      >
        {scroll ? (
          <ScrollView
            automaticallyAdjustKeyboardInsets
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            contentContainerStyle={[content, style]}
            {...props}
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[{ flex: 1 }, content, style]} {...props}>
            {children}
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
