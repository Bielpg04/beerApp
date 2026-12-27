import { useEffect, useRef, type ReactNode } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTranslation } from '@/shared/i18n';
import { useTheme } from '@/shared/theme';

import { Text } from './text';

export interface SheetProps {
  visible: boolean;
  onClose: () => void;
  /**
   * Runs once it is off the screen. Open the photo picker, the share sheet… from here: iOS can't
   * present anything while the sheet is still closing, and the call would never come back.
   */
  onClosed?: () => void;
  title?: string;
  children: ReactNode;
}

/**
 * Simple bottom sheet built on Modal: slides up, closes on backdrop tap or back button, and scrolls
 * when its content doesn't fit. On iOS it covers pushed screens: close it before navigating.
 */
export function Sheet({ visible, onClose, onClosed, title, children }: SheetProps) {
  const { colors, radius, sizes, spacing } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  // iOS gives the focus back when a modal closes, and the keyboard would cover what was just chosen.
  useEffect(() => {
    if (visible) Keyboard.dismiss();
  }, [visible]);

  // Only iOS tells when a modal is gone; elsewhere there is nothing to wait for.
  const wasVisible = useRef(visible);
  useEffect(() => {
    if (wasVisible.current && !visible && Platform.OS !== 'ios') onClosed?.();
    wasVisible.current = visible;
  }, [visible, onClosed]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} onDismiss={onClosed}>
      <KeyboardAvoidingView behavior="padding" style={styles.container}>
        <Pressable
          testID="sheet-backdrop"
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.backdrop }]}
          onPress={onClose}
        />
        <View
          style={{
            backgroundColor: colors.surface,
            borderTopLeftRadius: radius.lg,
            borderTopRightRadius: radius.lg,
            flexShrink: 1,
            marginTop: insets.top + spacing.xl,
            paddingTop: spacing.lg,
            gap: spacing.md,
          }}
        >
          <View
            style={{
              alignSelf: 'center',
              width: sizes.sheetHandleWidth,
              height: sizes.sheetHandleHeight,
              borderRadius: radius.full,
              backgroundColor: colors.borderStrong,
            }}
          />
          {title ? (
            <Text variant="subtitle" accessibilityRole="header" style={{ paddingHorizontal: spacing.lg }}>
              {title}
            </Text>
          ) : null}
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={{
              paddingHorizontal: spacing.lg,
              paddingBottom: spacing.lg + insets.bottom,
              gap: spacing.md,
            }}
            keyboardShouldPersistTaps="handled"
            alwaysBounceVertical={false}
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'flex-end' },
  scroll: { flexGrow: 0, flexShrink: 1 },
});
