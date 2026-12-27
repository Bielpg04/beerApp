import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { useTheme } from '@/shared/theme';
import { Button, Text } from '@/shared/ui';

import { useVenueDetails } from '../api/details';
import { VenueMenu } from './venue-menu';

/** A venue: what it is, where, its crowdsourced menu and my friends' recent posts there. */
export function VenueDetails({
  id,
  onNavigate,
}: {
  id: string;
  /** Runs before opening another screen (e.g. to close the sheet that shows this). */
  onNavigate?: () => void;
}) {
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
        <VenueMenu venueId={venue.id} items={venue.menu} />
        <Button
          title={t('venues.menu.update')}
          variant="secondary"
          onPress={() => {
            onNavigate?.();
            router.push(`/venue/${venue.id}/update`);
          }}
        />
      </View>

      {venue.friendPosts.length > 0 ? (
        <View style={{ gap: spacing.xs }}>
          <Text variant="label">{t('venues.details.friends')}</Text>
          {venue.friendPosts.map((post) => (
            <Pressable
              key={post.id}
              accessibilityRole="link"
              onPress={() => {
                onNavigate?.();
                router.push(`/post/${post.id}`);
              }}
            >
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
