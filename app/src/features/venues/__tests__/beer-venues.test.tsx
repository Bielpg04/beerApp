import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import * as Location from 'expo-location';

import { i18n } from '@/shared/i18n';
import { supabase } from '@/shared/lib/supabase';

import { BeerVenues } from '..';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('expo-location', () => ({
  getForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  Accuracy: { Balanced: 3 },
}));
jest.mock('@/shared/lib/supabase', () => ({ supabase: { rpc: jest.fn() } }));

const t = (key: string, options?: object) => i18n.t(key as never, options as never) as unknown as string;
const rpc = supabase.rpc as jest.Mock;

async function renderIt() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  await render(
    <QueryClientProvider client={client}>
      <BeerVenues beerId="b1" />
    </QueryClientProvider>,
  );
}

beforeAll(() => i18n.changeLanguage('ca'));
beforeEach(() => {
  jest.clearAllMocks();
  rpc.mockResolvedValue({
    data: [
      { id: 'v1', name: 'Bar Marsella', kind: 'bar', city: 'Barcelona', post_count: 3, distance_m: 450 },
    ],
    error: null,
  });
});

it('lists where the beer was drunk, nearest first when my location is already allowed', async () => {
  (Location.getForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'granted' });
  (Location.getCurrentPositionAsync as jest.Mock).mockResolvedValue({
    coords: { latitude: 41.38, longitude: 2.17 },
  });
  await renderIt();
  expect(await screen.findByText('Bar Marsella')).toBeOnTheScreen();
  expect(rpc).toHaveBeenCalledWith('beer_venues', { beer_id: 'b1', lng: 2.17, lat: 41.38 });
  expect(screen.getByText('Barcelona · 450 m')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Bar Marsella'));
  expect(router.push).toHaveBeenCalledWith('/venue/v1');
});

it('does not ask for the location on a beer page', async () => {
  (Location.getForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'undetermined' });
  await renderIt();
  await screen.findByText('Bar Marsella');
  expect(rpc).toHaveBeenCalledWith('beer_venues', { beer_id: 'b1' });
});

it('renders nothing when nobody has logged it at a venue', async () => {
  (Location.getForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'denied' });
  rpc.mockResolvedValue({ data: [], error: null });
  await renderIt();
  await new Promise((r) => setTimeout(r, 50));
  expect(screen.queryByText(t('venues.beer.title'))).toBeNull();
});
