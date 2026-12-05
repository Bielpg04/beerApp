import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { useTheme } from '@/shared/theme';
import { Button, Card, Text } from '@/shared/ui';

import type { Serving } from '../api/menu';

const KEY = 'menu-help-dismissed';
const DAY_MS = 24 * 3600_000;

async function readDismissed(): Promise<string[]> {
  try {
    return JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]') as string[];
  } catch {
    return [];
  }
}

export interface HelpMenuCardProps {
  postId: string;
  venueId: string;
  venueName: string;
  beerId: string;
  beerName: string;
  serving: Serving;
  /** When the post was published: the card only shows for a day. */
  createdAt: string;
}

/** After logging a beer at a venue: "Help fill the menu", which can be dismissed for that post. */
export function HelpMenuCard({
  postId,
  venueId,
  venueName,
  beerId,
  beerName,
  serving,
  createdAt,
}: HelpMenuCardProps) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const queryClient = useQueryClient();
  const dismissed = useQuery({ queryKey: ['menu-help-dismissed'], queryFn: readDismissed });
  const [now] = useState(() => Date.now());
  if (now - new Date(createdAt).getTime() > DAY_MS) return null;
  if (!dismissed.data || dismissed.data.includes(postId)) return null;

  const dismiss = async () => {
    const next = [postId, ...dismissed.data].slice(0, 100);
    queryClient.setQueryData(['menu-help-dismissed'], next);
    await AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => undefined);
  };

  return (
    <Card>
      <Text>{t('venues.menu.helpHint', { name: venueName })}</Text>
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <Button
            title={t('venues.menu.help')}
            onPress={() =>
              router.push(
                `/venue/${venueId}/update?beer=${beerId}&name=${encodeURIComponent(beerName)}&serving=${serving}`,
              )
            }
          />
        </View>
        <Button title={t('venues.menu.notNow')} variant="ghost" onPress={() => void dismiss()} />
      </View>
    </Card>
  );
}
