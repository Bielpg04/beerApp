import { router } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { avatarUrl } from '@/shared/lib/avatars';
import { useTheme } from '@/shared/theme';
import { Avatar, Button, EmptyState, Text, underHeader } from '@/shared/ui';

import { useMarkNotificationsRead, useNotifications } from '../api/notifications';
import { PushPrompt } from '../components/push-prompt';
import { notificationHref } from '../lib/href';
import type { AppNotification } from '../types';

/** My notifications, newest first; opening one marks it as read. */
export function NotificationsScreen() {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const list = useNotifications();
  const markRead = useMarkNotificationsRead();
  const items = useMemo(() => list.data?.pages.flat() ?? [], [list.data]);

  if (list.isError && items.length === 0) {
    return (
      <EmptyState emoji="📡" title={t('common.connectionError')}>
        <Button title={t('common.retry')} onPress={() => void list.refetch()} />
      </EmptyState>
    );
  }
  if (list.isPending) return <EmptyState emoji="🔔" title={t('common.loading')} />;

  const open = (n: AppNotification) => {
    if (!n.read_at) markRead.mutate([n.id]);
    router.push(notificationHref(n) as never);
  };

  return (
    <FlatList
      {...underHeader}
      style={{ backgroundColor: colors.background }}
      data={items}
      keyExtractor={(n) => n.id}
      contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm }}
      ListHeaderComponent={
        <View style={{ gap: spacing.sm, marginBottom: spacing.sm }}>
          <PushPrompt />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
            {items.some((n) => !n.read_at) ? (
              <Button
                title={t('notifications.markAllRead')}
                variant="ghost"
                onPress={() => markRead.mutate(null)}
              />
            ) : (
              <View />
            )}
            <Button
              title={t('notifications.settings.open')}
              variant="ghost"
              onPress={() => router.push('/notifications/settings')}
            />
          </View>
        </View>
      }
      ListEmptyComponent={
        <EmptyState emoji="🔔" title={t('notifications.empty')} message={t('notifications.emptyHint')} />
      }
      renderItem={({ item }) => <NotificationRow notification={item} onPress={() => open(item)} />}
      onEndReachedThreshold={0.5}
      onEndReached={() => {
        if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage();
      }}
      onRefresh={() => void list.refetch()}
      refreshing={list.isRefetching && !list.isFetchingNextPage}
      ListFooterComponent={list.isFetchingNextPage ? <ActivityIndicator /> : undefined}
    />
  );
}

function NotificationRow({
  notification: n,
  onPress,
}: {
  notification: AppNotification;
  onPress: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { colors, spacing, radius } = useTheme();
  const actor = n.actor_display_name || n.actor_username || t('notifications.someone');
  const text = t(`notifications.text.${n.type}`, {
    actor,
    beer: n.beer_name ?? t('notifications.beer'),
    name: n.achievement_code
      ? t(`achievements.items.${n.achievement_code}` as 'achievements.items.first_beer')
      : '',
  });
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        padding: spacing.md,
        borderRadius: radius.md,
        backgroundColor: n.read_at ? colors.background : colors.surfaceAlt,
      }}
    >
      {n.type === 'achievement' || !n.actor_id ? (
        <Text
          allowFontScaling={false}
          style={{ fontSize: 28, lineHeight: 40, width: 40, textAlign: 'center' }}
        >
          🏆
        </Text>
      ) : (
        <Avatar name={actor} uri={avatarUrl(n.actor_avatar_path)} size={40} />
      )}
      <View style={{ flex: 1 }}>
        <Text>{text}</Text>
        <Text variant="caption" muted>
          {new Date(n.created_at).toLocaleString(i18n.language, { dateStyle: 'short', timeStyle: 'short' })}
        </Text>
      </View>
      {n.read_at ? null : (
        <View
          accessibilityLabel={t('notifications.unread')}
          style={{ width: 10, height: 10, borderRadius: radius.full, backgroundColor: colors.primary }}
        />
      )}
    </Pressable>
  );
}
