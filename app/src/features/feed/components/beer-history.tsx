import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { supabase } from '@/shared/lib/supabase';
import { useTheme } from '@/shared/theme';
import { Card, Text } from '@/shared/ui';

import type { Author } from '../types';
import { AuthorLine } from './author-line';

type FriendRow = {
  id: string;
  username: string;
  display_name: string | null;
  avatar_path: string | null;
  count: number;
};

function useBeerHistory(beerId: string) {
  return useQuery({
    queryKey: ['posts', 'beer-history', beerId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('beer_history', { beer_id: beerId });
      if (error) throw error;
      const row = data?.[0];
      const friends = ((row?.friends ?? []) as FriendRow[]).map((f) => ({
        author: {
          id: f.id,
          username: f.username,
          displayName: f.display_name,
          avatarPath: f.avatar_path,
        } as Author,
        count: f.count,
      }));
      return { myCount: row?.my_count ?? 0, friends };
    },
  });
}

/** On a beer's page: how many times I drank it and which friends did. */
export function BeerHistory({ beerId }: { beerId: string }) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const history = useBeerHistory(beerId);
  if (!history.data) return null;
  const { myCount, friends } = history.data;

  return (
    <Card>
      <Text variant="label">
        {myCount > 0 ? t('feed.history.mine', { count: myCount }) : t('feed.history.never')}
      </Text>
      {friends.length > 0 ? (
        <View style={{ gap: spacing.sm }}>
          <Text muted>{t('feed.history.friends')}</Text>
          {friends.map((f) => (
            <AuthorLine
              key={f.author.id}
              author={f.author}
              size={28}
              right={
                <Text variant="caption" muted>
                  {t('feed.history.times', { count: f.count })}
                </Text>
              }
            />
          ))}
        </View>
      ) : null}
    </Card>
  );
}
