import { router } from 'expo-router';
import { Pressable } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { Card, Text } from '@/shared/ui';

import { useBeerVenues } from '../api/details';
import { useKnownPosition } from '../lib/location';

/** On a beer's page: the venues where it has been drunk (never asks for the location). */
export function BeerVenues({ beerId }: { beerId: string }) {
  const { t } = useTranslation();
  const position = useKnownPosition();
  const venues = useBeerVenues(beerId, position.data ?? null, position.isFetched);
  if (!venues.data?.length) return null;

  return (
    <Card>
      <Text variant="label">{t('venues.beer.title')}</Text>
      {venues.data.map((venue) => (
        <Pressable key={venue.id} accessibilityRole="link" onPress={() => router.push(`/venue/${venue.id}`)}>
          <Text>{venue.name}</Text>
          <Text variant="caption" muted>
            {[venue.city, venue.distanceM !== null ? formatDistance(venue.distanceM) : null]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </Pressable>
      ))}
    </Card>
  );
}

function formatDistance(m: number): string {
  return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`;
}
