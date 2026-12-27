import { useEffect, type ReactNode } from 'react';
import { Keyboard, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTranslation } from '@/shared/i18n';
import { useTheme } from '@/shared/theme';

import { Text } from './text';

export interface SheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}

/**
 * Simple bottom sheet built on Modal: slides up, closes on backdrop tap or back button, and scrolls
 * when its content doesn't fit. On iOS it covers pushed screens: close it before navigating.
 */
export function Sheet({ visible, onClose, title, children }: SheetProps) {
  const { colors, radius, spacing } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  // iOS gives the focus back when a modal closes, and the keyboard would cover what was just chosen.
  useEffect(() => {
    if (visible) Keyboard.dismiss();
  }, [visible]);
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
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
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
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
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2 },
});
