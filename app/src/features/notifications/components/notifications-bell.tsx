import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { fonts, useTheme } from '@/shared/theme';
import { Text } from '@/shared/ui';

import { useUnreadNotifications } from '../api/notifications';

/** 🔔 with the unread count; opens /notifications. */
export function NotificationsBell() {
  const { t } = useTranslation();
  const { colors, radius } = useTheme();
  const unread = useUnreadNotifications().data ?? 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        unread > 0 ? t('notifications.bellUnread', { count: unread }) : t('notifications.bell')
      }
      hitSlop={8}
      onPress={() => router.push('/notifications')}
      style={{ padding: 4 }}
    >
      <Text style={{ fontSize: 24, lineHeight: 30 }}>🔔</Text>
      {unread > 0 ? (
        <View
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            minWidth: 18,
            paddingHorizontal: 4,
            borderRadius: radius.full,
            backgroundColor: colors.danger,
            alignItems: 'center',
          }}
        >
          <Text variant="caption" style={{ color: colors.onDanger, fontFamily: fonts.bodyBold }}>
            {unread > 99 ? '99+' : String(unread)}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}
