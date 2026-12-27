import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useColorScheme } from 'react-native';

import { i18n } from '@/shared/i18n';
import { supabase } from '@/shared/lib/supabase';

import { MapScreen } from '..';

const mockMap: { props: Record<string, (...args: unknown[]) => unknown> } = { props: {} };
const mockQuery = jest.fn();
const mockFlyTo = jest.fn();
const mockEaseTo = jest.fn();
jest.mock('@maplibre/maplibre-react-native', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    Map: React.forwardRef(function MockMap(props: { children?: React.ReactNode }, ref) {
      React.useImperativeHandle(ref, () => ({ queryRenderedFeatures: mockQuery }));
      mockMap.props = props as never;
      return <View testID="map">{props.children}</View>;
    }),
    Camera: React.forwardRef(function MockCamera(_props, ref) {
      React.useImperativeHandle(ref, () => ({ flyTo: mockFlyTo, easeTo: mockEaseTo }));
      return null;
    }),
    GeoJSONSource: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
    Layer: () => null,
    UserLocation: () => <View testID="my-dot" />,
  };
});
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('expo-location', () => ({
  requestForegroundPermissionsAsync: jest.fn(),
  getForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  Accuracy: { Balanced: 3 },
}));
jest.mock('@/shared/lib/supabase', () => ({
  supabase: {
    rpc: jest.fn(),
    functions: { invoke: jest.fn(async () => ({ data: { synced: 0, skipped: 1 }, error: null })) },
  },
}));

const t = (key: string, options?: object) => i18n.t(key as never, options as never) as unknown as string;
const rpc = supabase.rpc as jest.Mock;
const region = (zoom: number) => ({
  nativeEvent: {
    zoom,
    center: [2.17, 41.38],
    bounds: [2.16, 41.37, 2.18, 41.39],
    bearing: 0,
    pitch: 0,
    animated: false,
    userInteraction: true,
  },
});

async function renderMap() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  await render(
    <QueryClientProvider client={client}>
      <MapScreen />
    </QueryClientProvider>,
  );
}

beforeAll(() => i18n.changeLanguage('ca'));
beforeEach(() => {
  jest.clearAllMocks();
  (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'granted' });
  (Location.getCurrentPositionAsync as jest.Mock).mockResolvedValue({
    coords: { latitude: 41.4, longitude: 2.2 },
  });
  rpc.mockImplementation(async (fn: string) => {
    if (fn === 'venues_in_bbox')
      return { data: [{ id: 'v1', name: 'Bar Marsella', kind: 'bar', lng: 2.17, lat: 41.38 }], error: null };
    if (fn === 'venue_details')
      return {
        data: [
          {
            id: 'v1',
            name: 'Bar Marsella',
            kind: 'bar',
            address: 'Sant Pau 65',
            city: 'Barcelona',
            lng: 2.17,
            lat: 41.38,
            menu: [
              {
                beer_id: 'b1',
                beer_name: 'Absenta Ale',
                serving: 'tap',
                yes_votes: 2,
                no_votes: 0,
                my_vote: null,
                median_price: null,
                currency: null,
                volume_ml: null,
                price_updated_at: null,
                last_confirmed_at: '2026-12-01T10:00:00Z',
              },
            ],
            friend_posts: [
              {
                id: 'p1',
                beer_name: 'Moritz 7',
                author_username: 'anna',
                author_display_name: 'Anna',
                created_at: '2026-12-01T10:00:00Z',
              },
            ],
          },
        ],
        error: null,
      };
    return { data: null, error: null };
  });
});

it('loads the venues of what I see when close enough, and fills the area from OSM', async () => {
  await renderMap();
  await act(() => mockMap.props.onRegionDidChange!(region(14)));
  await waitFor(() =>
    expect(rpc).toHaveBeenCalledWith('venues_in_bbox', {
      west: 2.16,
      south: 41.37,
      east: 2.18,
      north: 41.39,
    }),
  );
  expect(supabase.functions.invoke).toHaveBeenCalledWith('venues-sync', {
    body: { west: 2.16, south: 41.37, east: 2.18, north: 41.39 },
  });
});

it('follows the light and dark mode', async () => {
  await renderMap();
  expect(mockMap.props.mapStyle).toMatch(/liberty$/);
  (useColorScheme as jest.Mock).mockReturnValue('dark');
  await renderMap();
  expect(mockMap.props.mapStyle).toMatch(/dark$/);
  (useColorScheme as jest.Mock).mockReturnValue('light');
});

it('asks me to zoom in when the map is too far out', async () => {
  await renderMap();
  await act(() => mockMap.props.onRegionDidChange!(region(10)));
  expect(await screen.findByText(t('venues.map.zoomIn'))).toBeOnTheScreen();
  expect(rpc).not.toHaveBeenCalledWith('venues_in_bbox', expect.anything());
  expect(supabase.functions.invoke).not.toHaveBeenCalled();
});

it('opens a venue I tap', async () => {
  mockQuery.mockResolvedValue([
    { type: 'Feature', properties: { id: 'v1' }, geometry: { type: 'Point', coordinates: [2.17, 41.38] } },
  ]);
  await renderMap();
  await act(() => mockMap.props.onPress!({ nativeEvent: { point: [10, 10], lngLat: [2.17, 41.38] } }));
  expect(await screen.findByText('Bar Marsella')).toBeOnTheScreen();
  expect(screen.getByText('Absenta Ale')).toBeOnTheScreen();
});

it("closes the venue to open a friend's post there", async () => {
  mockQuery.mockResolvedValue([
    { type: 'Feature', properties: { id: 'v1' }, geometry: { type: 'Point', coordinates: [2.17, 41.38] } },
  ]);
  await renderMap();
  await act(() => mockMap.props.onPress!({ nativeEvent: { point: [10, 10], lngLat: [2.17, 41.38] } }));
  await fireEvent.press(await screen.findByRole('link'));
  expect(router.push).toHaveBeenCalledWith('/post/p1');
  expect(screen.queryByText('Bar Marsella')).toBeNull();
});

it('closes the venue to update its menu, so it can be opened again', async () => {
  mockQuery.mockResolvedValue([
    { type: 'Feature', properties: { id: 'v1' }, geometry: { type: 'Point', coordinates: [2.17, 41.38] } },
  ]);
  await renderMap();
  const tapVenue = () =>
    act(() => mockMap.props.onPress!({ nativeEvent: { point: [10, 10], lngLat: [2.17, 41.38] } }));
  await tapVenue();
  await fireEvent.press(await screen.findByRole('button', { name: t('venues.menu.update') }));
  expect(router.push).toHaveBeenCalledWith('/venue/v1/update');
  expect(screen.queryByText('Bar Marsella')).toBeNull();
  await tapVenue();
  expect(await screen.findByText('Bar Marsella')).toBeOnTheScreen();
});

it('zooms into a cluster I tap', async () => {
  mockQuery.mockResolvedValue([
    {
      type: 'Feature',
      properties: { cluster: true, point_count: 5 },
      geometry: { type: 'Point', coordinates: [2.17, 41.38] },
    },
  ]);
  await renderMap();
  await act(() => mockMap.props.onRegionDidChange!(region(13)));
  await act(() => mockMap.props.onPress!({ nativeEvent: { point: [10, 10], lngLat: [2.17, 41.38] } }));
  expect(mockEaseTo).toHaveBeenCalledWith(expect.objectContaining({ center: [2.17, 41.38], zoom: 15 }));
});

it('opens where I am, with my dot', async () => {
  await renderMap();
  await waitFor(() =>
    expect(mockFlyTo).toHaveBeenCalledWith(expect.objectContaining({ center: [2.2, 41.4], duration: 0 })),
  );
  expect(screen.getByTestId('my-dot')).toBeOnTheScreen();
});

it('stays on the default place without my dot when I deny the location', async () => {
  (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'denied' });
  await renderMap();
  await waitFor(() => expect(Location.requestForegroundPermissionsAsync).toHaveBeenCalled());
  expect(mockFlyTo).not.toHaveBeenCalled();
  expect(screen.queryByTestId('my-dot')).toBeNull();
  expect(screen.queryByText(t('venues.map.noLocation'))).toBeNull();
});

it('centres on me', async () => {
  await renderMap();
  await waitFor(() => expect(mockFlyTo).toHaveBeenCalled());
  mockFlyTo.mockClear();
  await fireEvent.press(screen.getByRole('button', { name: t('venues.map.center') }));
  await waitFor(() =>
    expect(mockFlyTo).toHaveBeenCalledWith(expect.objectContaining({ center: [2.2, 41.4] })),
  );
});

it('says so when I deny the location', async () => {
  (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'denied' });
  await renderMap();
  await fireEvent.press(screen.getByRole('button', { name: t('venues.map.center') }));
  expect(await screen.findByText(t('venues.map.noLocation'))).toBeOnTheScreen();
});

describe('filters', () => {
  it('shows only venues with something on tap', async () => {
    await renderMap();
    await act(() => mockMap.props.onRegionDidChange!(region(14)));
    await fireEvent.press(screen.getByRole('button', { name: t('venues.filters.tap') }));
    await waitFor(() =>
      expect(rpc).toHaveBeenLastCalledWith('venues_in_bbox', {
        west: 2.16,
        south: 41.37,
        east: 2.18,
        north: 41.39,
        serving: 'tap',
      }),
    );
  });

  it('shows only where my friends drank', async () => {
    await renderMap();
    await act(() => mockMap.props.onRegionDidChange!(region(14)));
    await fireEvent.press(screen.getByRole('button', { name: t('venues.filters.friends') }));
    await waitFor(() =>
      expect(rpc).toHaveBeenLastCalledWith('venues_in_bbox', {
        west: 2.16,
        south: 41.37,
        east: 2.18,
        north: 41.39,
        friends_only: true,
      }),
    );
  });

  it('shows only venues that have a beer I pick, and clears it', async () => {
    rpc.mockImplementation(async (fn: string) => {
      if (fn === 'search_beers')
        return {
          data: [
            { id: 'b9', name: 'Moritz', brand: 'Moritz', image_thumb_url: null, abv: 5.4, style_code: null },
          ],
          error: null,
        };
      return { data: [], error: null };
    });
    await renderMap();
    await act(() => mockMap.props.onRegionDidChange!(region(14)));
    await fireEvent.press(screen.getByRole('button', { name: t('venues.filters.beer') }));
    await fireEvent.changeText(screen.getByLabelText(t('venues.filters.beerSearch')), 'moritz');
    await fireEvent.press(await screen.findByRole('button', { name: 'Moritz, Moritz' }));
    await waitFor(() =>
      expect(rpc).toHaveBeenLastCalledWith('venues_in_bbox', {
        west: 2.16,
        south: 41.37,
        east: 2.18,
        north: 41.39,
        beer_id: 'b9',
      }),
    );
    await fireEvent.press(
      screen.getByRole('button', { name: t('venues.filters.clearBeer', { name: 'Moritz' }) }),
    );
    await waitFor(() =>
      expect(rpc).toHaveBeenLastCalledWith('venues_in_bbox', {
        west: 2.16,
        south: 41.37,
        east: 2.18,
        north: 41.39,
      }),
    );
  });
});
