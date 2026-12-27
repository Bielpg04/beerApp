import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { avatarUrl } from '@/shared/lib/avatars';
import { useTheme } from '@/shared/theme';
import { Avatar, Text } from '@/shared/ui';

import type { Author } from '../types';

/** Avatar and name that open someone's profile, with something on the right. */
export function AuthorLine({
  author,
  right,
  size = 36,
  onNavigate,
}: {
  author: Author;
  right?: ReactNode;
  size?: number;
  /** Runs before opening the profile (e.g. to close the sheet that shows this). */
  onNavigate?: () => void;
}) {
  const { spacing } = useTheme();
  const name = author.displayName ?? author.username;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={name}
        onPress={() => {
          onNavigate?.();
          router.push(`/user/${author.id}`);
        }}
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}
      >
        <Avatar name={name} uri={avatarUrl(author.avatarPath)} size={size} />
        <Text variant="label" numberOfLines={1} style={{ flexShrink: 1 }}>
          {name}
        </Text>
      </Pressable>
      {right}
    </View>
  );
}
