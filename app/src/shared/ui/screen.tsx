import { HeaderHeightContext } from 'expo-router/react-navigation';
import { createContext, useCallback, useContext, useRef, type ReactNode } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewInstance,
  type ScrollViewProps,
  type ViewProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SafeAreaView as NativeSafeAreaView } from 'react-native-screens/experimental';

import { useTheme } from '@/shared/theme';

const IOS = Platform.OS === 'ios';

/**
 * For any list or scroll view that fills a screen with a native header: on iOS the header is glass
 * and floats over the screen, so the content has to start below it and scroll behind it.
 */
export const underHeader = {
  contentInsetAdjustmentBehavior: 'automatic',
} satisfies Partial<ScrollViewProps>;

const ScrollToEnd = createContext<() => void>(() => {});

/**
 * An onFocus for a field at the end of a scroll screen with its button below: iOS only brings the
 * text being typed above the keyboard, and the button would stay hidden.
 */
export function useShowEndOnFocus(): () => void {
  const scrollToEnd = useContext(ScrollToEnd);
  return useCallback(() => {
    if (Keyboard.isVisible()) return scrollToEnd();
    const shown = Keyboard.addListener('keyboardDidShow', () => {
      shown.remove();
      scrollToEnd();
    });
  }, [scrollToEnd]);
}

export interface ScreenProps extends ViewProps {
  scroll?: boolean;
}

/**
 * Root container for screens: safe area, themed background and standard padding. Keeps the content
 * above the keyboard, and a tap on a button works at once while it is open (it doesn't only close it).
 */
export function Screen({ scroll = false, style, children, ...props }: ScreenProps) {
  const { spacing } = useTheme();
  const headerHeight = useContext(HeaderHeightContext) ?? 0;
  // Room above the title, except below a native header, which already has it.
  const content = {
    paddingTop: headerHeight > 0 ? spacing.lg : spacing.xxl,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    gap: spacing.lg,
  };
  const scrollView = useRef<ScrollViewInstance>(null);
  const scrollToEnd = useCallback(() => scrollView.current?.scrollToEnd({ animated: true }), []);

  if (scroll)
    return (
      <Safe header={headerHeight > 0} scroll>
        <KeyboardAvoidingView
          behavior="padding"
          // On iOS the scroll view adjusts its own insets and brings the focused field into view.
          enabled={!IOS}
          keyboardVerticalOffset={headerHeight}
          style={styles.fill}
        >
          <ScrollView
            ref={scrollView}
            automaticallyAdjustKeyboardInsets
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={IOS ? 'interactive' : 'on-drag'}
            {...(headerHeight > 0 ? underHeader : null)}
            contentContainerStyle={[content, style]}
            {...props}
          >
            <ScrollToEnd.Provider value={scrollToEnd}>{children}</ScrollToEnd.Provider>
          </ScrollView>
        </KeyboardAvoidingView>
      </Safe>
    );

  return (
    <Safe header={headerHeight > 0}>
      <KeyboardAvoidingView
        behavior="padding"
        // Android lays the screen out below the header; iOS, behind it.
        keyboardVerticalOffset={IOS ? 0 : headerHeight}
        style={styles.fill}
      >
        <View style={[styles.fill, content, style]} {...props}>
          {children}
        </View>
      </KeyboardAvoidingView>
    </Safe>
  );
}

/** The safe area of a screen, which depends on whether it has a native header. */
function Safe({
  header,
  scroll = false,
  children,
}: {
  header: boolean;
  scroll?: boolean;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  const style = [styles.fill, { backgroundColor: colors.background }];
  if (header && IOS && !scroll)
    // Only the native one knows how much of the screen the header covers.
    return (
      <NativeSafeAreaView edges={{ top: true, left: true, right: true }} style={style}>
        {children}
      </NativeSafeAreaView>
    );
  return (
    <SafeAreaView edges={header ? ['left', 'right'] : ['top', 'left', 'right']} style={style}>
      {children}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
