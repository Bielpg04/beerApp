import { Camera, GeoJSONSource, Layer, Map } from '@maplibre/maplibre-react-native';
import { router } from 'expo-router';
import { Platform, Pressable, View } from 'react-native';

import { useTheme } from '@/shared/theme';
import { Text } from '@/shared/ui';

import { useMapStyle } from '../lib/map-style';

export type VisitedVenue = { id: string; name: string; count: number; lng: number; lat: number };

/** The bars someone drank at, on a small map (native only) and as a list. */
export function VisitedVenuesMap({ venues }: { venues: VisitedVenue[] }) {
  const { colors, radius, spacing } = useTheme();
  const mapStyle = useMapStyle();
  const first = venues[0];
  return (
    <View style={{ gap: spacing.sm }}>
      {Platform.OS !== 'web' && first ? (
        <View style={{ height: 220, borderRadius: radius.lg, overflow: 'hidden' }}>
          <Map style={{ flex: 1 }} mapStyle={mapStyle} attribution logo={false}>
            <Camera initialViewState={{ center: [first.lng, first.lat], zoom: 11 }} />
            <GeoJSONSource
              id="visited"
              data={{
                type: 'FeatureCollection',
                features: venues.map((v) => ({
                  type: 'Feature' as const,
                  properties: { id: v.id, count: v.count },
                  geometry: { type: 'Point' as const, coordinates: [v.lng, v.lat] },
                })),
              }}
            >
              <Layer
                id="visited-points"
                type="circle"
                paint={{
                  'circle-color': colors.primary,
                  'circle-radius': 7,
                  'circle-stroke-width': 2,
                  'circle-stroke-color': '#fff',
                }}
              />
            </GeoJSONSource>
          </Map>
        </View>
      ) : null}
      {venues.map((v) => (
        <Pressable key={v.id} accessibilityRole="link" onPress={() => router.push(`/venue/${v.id}`)}>
          <Text>{v.name}</Text>
        </Pressable>
      ))}
    </View>
  );
}
