import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { Button, Card, Screen, Text } from '@/shared/ui';

import { useSyncVenues, useVenuesNear } from '../api/venues';
import { boundsAround, usePosition } from '../lib/location';

/** On the web there is no native map: the venues near me as a list. */
export function MapScreen() {
  const { t } = useTranslation();
  const position = usePosition(true);
  const here = position.data ?? null;
  const near = useVenuesNear(here);
  const { mutate: syncArea } = useSyncVenues();

  useEffect(() => {
    if (here) syncArea(boundsAround(here));
  }, [here, syncArea]);

  return (
    <Screen scroll>
      <Text variant="title" accessibilityRole="header">
        {t('tabs.map')}
      </Text>
      <Card>
        <Text muted>{t('venues.map.webOnly')}</Text>
      </Card>
      {position.isFetched && !here ? <Text muted>{t('venues.map.noLocation')}</Text> : null}
      {near.data?.map((venue) => (
        <Pressable key={venue.id} accessibilityRole="link" onPress={() => router.push(`/venue/${venue.id}`)}>
          <Text>{venue.name}</Text>
          <Text variant="caption" muted>
            {[venue.address, venue.distanceM !== null ? `${Math.round(venue.distanceM)} m` : null]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </Pressable>
      ))}
      <Button title={t('common.retry')} variant="ghost" onPress={() => void position.refetch()} />
    </Screen>
  );
}
