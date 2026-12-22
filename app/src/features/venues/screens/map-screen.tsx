import {
  Camera,
  GeoJSONSource,
  Layer,
  Map,
  UserLocation,
  type CameraRef,
  type MapRef,
} from '@maplibre/maplibre-react-native';
import { useMemo, useRef, useState } from 'react';
import { View } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { useTheme } from '@/shared/theme';
import { Button, Card, Sheet, Text } from '@/shared/ui';

import { useSyncVenues, useVenuesInBbox, type Bounds } from '../api/venues';
import { VenueDetails } from '../components/venue-details';
import { getPosition } from '../lib/location';

export const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
/** Barcelona, when the location is unknown. */
const DEFAULT_CENTER: [number, number] = [2.1734, 41.3851];
/** Below this zoom the map shows no venues (too many, and too big an area to sync). */
export const MIN_VENUE_ZOOM = 13;

type RegionEvent = { nativeEvent: { zoom: number; bounds: [number, number, number, number] } };
type PressEvt = { nativeEvent: { point: [number, number]; lngLat: [number, number] } };

/** The bars map: venues of the visible area (synced from OSM on demand), clusters, my location. */
export function MapScreen() {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const mapRef = useRef<MapRef>(null);
  const cameraRef = useRef<CameraRef>(null);
  const [bounds, setBounds] = useState<Bounds | null>(null);
  const [zoom, setZoom] = useState(14);
  const [selected, setSelected] = useState<string | null>(null);
  const [noLocation, setNoLocation] = useState(false);
  const venues = useVenuesInBbox(zoom >= MIN_VENUE_ZOOM ? bounds : null);
  const sync = useSyncVenues();

  const shape = useMemo(
    () => ({
      type: 'FeatureCollection' as const,
      features: (venues.data ?? []).map((v) => ({
        type: 'Feature' as const,
        properties: { id: v.id, name: v.name, kind: v.kind },
        geometry: { type: 'Point' as const, coordinates: [v.lng, v.lat] },
      })),
    }),
    [venues.data],
  );

  const onRegion = (e: RegionEvent) => {
    const [west, south, east, north] = e.nativeEvent.bounds;
    setZoom(e.nativeEvent.zoom);
    if (e.nativeEvent.zoom < MIN_VENUE_ZOOM) return;
    const next = { west, south, east, north };
    setBounds(next);
    sync.mutate(next);
  };

  const onPress = async (e: PressEvt) => {
    const features = (await mapRef.current?.queryRenderedFeatures(e.nativeEvent.point, {
      layers: ['venue-clusters', 'venue-points'],
    })) as
      | {
          properties?: { id?: string; cluster?: boolean } | null;
          geometry: { coordinates: [number, number] };
        }[]
      | undefined;
    const feature = features?.[0];
    if (!feature?.properties) return;
    if (feature.properties.cluster) {
      cameraRef.current?.easeTo({ center: feature.geometry.coordinates, zoom: zoom + 2, duration: 300 });
    } else if (feature.properties.id) {
      setSelected(feature.properties.id);
    }
  };

  const center = async () => {
    const position = await getPosition();
    if (!position) {
      setNoLocation(true);
      return;
    }
    setNoLocation(false);
    cameraRef.current?.flyTo({ center: [position.lng, position.lat], zoom: 15, duration: 600 });
  };

  return (
    <View style={{ flex: 1 }}>
      <Map
        ref={mapRef}
        style={{ flex: 1 }}
        mapStyle={MAP_STYLE}
        attribution
        logo={false}
        onRegionDidChange={onRegion as never}
        onPress={((e: PressEvt) => void onPress(e)) as never}
      >
        <Camera ref={cameraRef} initialViewState={{ center: DEFAULT_CENTER, zoom: 14 }} />
        <UserLocation />
        <GeoJSONSource id="venues" data={shape} cluster clusterRadius={40} clusterMaxZoom={15}>
          <Layer
            id="venue-clusters"
            type="circle"
            filter={['has', 'point_count']}
            paint={{ 'circle-color': colors.primary, 'circle-radius': 18, 'circle-opacity': 0.85 }}
          />
          <Layer
            id="venue-cluster-count"
            type="symbol"
            filter={['has', 'point_count']}
            layout={{ 'text-field': ['get', 'point_count_abbreviated'], 'text-size': 12 }}
          />
          <Layer
            id="venue-points"
            type="circle"
            filter={['!', ['has', 'point_count']]}
            paint={{
              'circle-color': colors.primary,
              'circle-radius': 7,
              'circle-stroke-width': 2,
              'circle-stroke-color': '#fff',
            }}
          />
        </GeoJSONSource>
      </Map>

      <View
        style={{
          position: 'absolute',
          left: spacing.lg,
          right: spacing.lg,
          bottom: spacing.xl,
          gap: spacing.sm,
        }}
      >
        {zoom < MIN_VENUE_ZOOM ? (
          <Card>
            <Text style={{ textAlign: 'center' }}>{t('venues.map.zoomIn')}</Text>
          </Card>
        ) : null}
        {noLocation ? (
          <Card>
            <Text style={{ textAlign: 'center' }}>{t('venues.map.noLocation')}</Text>
          </Card>
        ) : null}
        <Button title={t('venues.map.center')} variant="secondary" onPress={() => void center()} />
      </View>

      <Sheet visible={selected !== null} onClose={() => setSelected(null)}>
        {selected ? <VenueDetails id={selected} /> : null}
      </Sheet>
    </View>
  );
}
