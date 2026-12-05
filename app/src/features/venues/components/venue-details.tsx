import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { useTheme } from '@/shared/theme';
import { Text } from '@/shared/ui';

import { useVenueDetails } from '../api/details';

/** A venue: what it is, where, the beers logged there and my friends' recent posts there. */
export function VenueDetails({ id }: { id: string }) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const details = useVenueDetails(id);
  if (details.isPending) return <Text muted>{t('common.loading')}</Text>;
  if (!details.data) return <Text muted>{t('venues.details.notFound')}</Text>;
  const venue = details.data;

  return (
    <View style={{ gap: spacing.md }}>
      <View>
        <Text variant="title" accessibilityRole="header">
          {venue.name}
        </Text>
        <Text muted>
          {[t(`venues.kind.${venue.kind}`), venue.address, venue.city].filter(Boolean).join(' · ')}
        </Text>
      </View>

      <View style={{ gap: spacing.xs }}>
        <Text variant="label">{t('venues.details.beers')}</Text>
        {venue.beers.length === 0 ? <Text muted>{t('venues.details.noBeers')}</Text> : null}
        {venue.beers.map((beer) => (
          <Pressable
            key={beer.id}
            accessibilityRole="link"
            onPress={() => router.push(`/beer/${beer.id}`)}
            style={{ flexDirection: 'row', gap: spacing.sm }}
          >
            <Text>{beer.name}</Text>
            <Text muted>{t('venues.details.times', { count: beer.count })}</Text>
          </Pressable>
        ))}
      </View>

      {venue.friendPosts.length > 0 ? (
        <View style={{ gap: spacing.xs }}>
          <Text variant="label">{t('venues.details.friends')}</Text>
          {venue.friendPosts.map((post) => (
            <Pressable key={post.id} accessibilityRole="link" onPress={() => router.push(`/post/${post.id}`)}>
              <Text>
                {post.authorName} <Text muted>· {post.beerName}</Text>
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}
