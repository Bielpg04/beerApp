import {
  Camera,
  GeoJSONSource,
  Layer,
  Map,
  UserLocation,
  type CameraRef,
  type MapRef,
} from '@maplibre/maplibre-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-screens/experimental';

import { useBeerSearch } from '@/features/beers';
import { useTranslation } from '@/shared/i18n';
import { useDebounced } from '@/shared/lib/use-debounced';
import { useTheme } from '@/shared/theme';
import { Button, Card, Input, Sheet, Text } from '@/shared/ui';

import { useSyncVenues, useVenuesInBbox, type Bounds, type MapFilters } from '../api/venues';
import { VenueDetails } from '../components/venue-details';
import { getPosition } from '../lib/location';

export const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
/**
 * MapLibre's default font is not on this tile server, and a missing font hides the whole source
 * (no venues at all, not just no label). Every text layer has to use one the style has.
 */
export const MAP_FONT = ['Noto Sans Bold'];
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
  // MapLibre's dot asks for the permission by itself, so it only shows once we know we have it.
  const [showMe, setShowMe] = useState(false);
  const [filters, setFilters] = useState<MapFilters>({});
  const [beerFilter, setBeerFilter] = useState<{ id: string; name: string } | null>(null);
  const [pickingBeer, setPickingBeer] = useState(false);
  const venues = useVenuesInBbox(zoom >= MIN_VENUE_ZOOM ? bounds : null, {
    ...filters,
    beerId: beerFilter?.id,
  });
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
    setNoLocation(!position);
    if (!position) return;
    setShowMe(true);
    cameraRef.current?.flyTo({ center: [position.lng, position.lat], zoom: 15, duration: 600 });
  };

  // Opens where I am; without a location it stays on the default place.
  useEffect(() => {
    let active = true;
    void getPosition().then((position) => {
      if (!active || !position) return;
      setShowMe(true);
      cameraRef.current?.flyTo({ center: [position.lng, position.lat], zoom: 15, duration: 0 });
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <View style={{ flex: 1 }}>
      <Map
        ref={mapRef}
        style={{ flex: 1 }}
        mapStyle={MAP_STYLE}
        attribution
        // Under the filters: at the bottom the button would cover it, and OSM must be credited.
        attributionPosition={{ top: spacing.xxl * 3, right: spacing.lg }}
        logo={false}
        onRegionDidChange={onRegion as never}
        onPress={((e: PressEvt) => void onPress(e)) as never}
      >
        <Camera ref={cameraRef} initialViewState={{ center: DEFAULT_CENTER, zoom: 14 }} />
        {showMe ? <UserLocation /> : null}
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
            layout={{
              'text-field': ['get', 'point_count_abbreviated'],
              'text-size': 12,
              'text-font': MAP_FONT,
            }}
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
          top: spacing.xxl * 2,
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: spacing.sm,
        }}
      >
        {beerFilter ? (
          <FilterChip
            label={`✕ ${beerFilter.name}`}
            accessibilityLabel={t('venues.filters.clearBeer', { name: beerFilter.name })}
            selected
            onPress={() => setBeerFilter(null)}
          />
        ) : (
          <FilterChip
            label={t('venues.filters.beer')}
            selected={false}
            onPress={() => setPickingBeer(true)}
          />
        )}
        <FilterChip
          label={t('venues.filters.tap')}
          selected={filters.serving === 'tap'}
          onPress={() => setFilters((f) => ({ ...f, serving: f.serving === 'tap' ? undefined : 'tap' }))}
        />
        <FilterChip
          label={t('venues.filters.friends')}
          selected={!!filters.friendsOnly}
          onPress={() => setFilters((f) => ({ ...f, friendsOnly: !f.friendsOnly }))}
        />
      </View>

      {/* iOS draws the map behind the tab bar; Android already keeps the screen above it. */}
      <SafeAreaView
        edges={{ bottom: Platform.OS === 'ios' }}
        pointerEvents="box-none"
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end' }}
      >
        <View style={{ padding: spacing.lg, gap: spacing.sm }}>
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
      </SafeAreaView>

      <BeerFilterSheet
        visible={pickingBeer}
        onClose={() => setPickingBeer(false)}
        onPick={(beer) => {
          setBeerFilter(beer);
          setPickingBeer(false);
        }}
      />

      <Sheet visible={selected !== null} onClose={() => setSelected(null)}>
        {selected ? <VenueDetails id={selected} onOpenPost={() => setSelected(null)} /> : null}
      </Sheet>
    </View>
  );
}

function FilterChip({
  label,
  selected,
  onPress,
  accessibilityLabel,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
}) {
  const { colors, radius, spacing } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xs,
        borderRadius: radius.full,
        backgroundColor: selected ? colors.primary : colors.surface,
      }}
    >
      <Text variant="label">{label}</Text>
    </Pressable>
  );
}

function BeerFilterSheet({
  visible,
  onClose,
  onPick,
}: {
  visible: boolean;
  onClose: () => void;
  onPick: (beer: { id: string; name: string }) => void;
}) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const [query, setQuery] = useState('');
  const results = useBeerSearch(useDebounced(query, 300));
  return (
    <Sheet visible={visible} onClose={onClose} title={t('venues.filters.beer')}>
      <Input
        accessibilityLabel={t('venues.filters.beerSearch')}
        placeholder={t('venues.filters.beerSearch')}
        value={query}
        onChangeText={setQuery}
      />
      {query.trim().length >= 2
        ? results.data?.map((beer) => (
            <Pressable
              key={beer.id}
              accessibilityRole="button"
              accessibilityLabel={`${beer.name}, ${beer.brand}`}
              onPress={() => onPick({ id: beer.id, name: beer.name })}
              style={{ paddingVertical: spacing.xs }}
            >
              <Text>{beer.name}</Text>
              <Text variant="caption" muted>
                {beer.brand}
              </Text>
            </Pressable>
          ))
        : null}
    </Sheet>
  );
}
