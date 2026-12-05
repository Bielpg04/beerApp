import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as Location from 'expo-location';
import { useState } from 'react';

import { i18n } from '@/shared/i18n';
import { supabase } from '@/shared/lib/supabase';

import { VenuePicker, type PickedVenue } from '..';

jest.mock('expo-location', () => ({
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  Accuracy: { Balanced: 3 },
}));
jest.mock('@/shared/lib/supabase', () => ({
  supabase: { rpc: jest.fn(), functions: { invoke: jest.fn(async () => ({ data: {}, error: null })) } },
}));

const t = (key: string, options?: object) => i18n.t(key as never, options as never) as unknown as string;
const rpc = supabase.rpc as jest.Mock;
const onChange = jest.fn();

function Harness({ initial = null as PickedVenue | null }) {
  const [value, setValue] = useState<PickedVenue | null>(initial);
  return (
    <VenuePicker
      value={value}
      onChange={(next) => {
        onChange(next);
        setValue(next);
      }}
    />
  );
}

async function renderPicker(initial: PickedVenue | null = null) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  await render(
    <QueryClientProvider client={client}>
      <Harness initial={initial} />
    </QueryClientProvider>,
  );
}

const granted = () => {
  (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'granted' });
  (Location.getCurrentPositionAsync as jest.Mock).mockResolvedValue({
    coords: { latitude: 41.38, longitude: 2.17 },
  });
};

beforeAll(() => i18n.changeLanguage('ca'));
beforeEach(() => {
  jest.clearAllMocks();
  rpc.mockImplementation(async (fn: string) => {
    if (fn === 'venues_near')
      return {
        data: [{ id: 'v1', name: 'Bar Marsella', kind: 'bar', address: 'Sant Pau 65', distance_m: 20 }],
        error: null,
      };
    if (fn === 'search_venues')
      return {
        data: [
          {
            id: 'v2',
            name: 'Garage Beer Co.',
            kind: 'brewery',
            address: null,
            city: 'Barcelona',
            distance_m: 800,
          },
        ],
        error: null,
      };
    if (fn === 'create_venue') return { data: 'v-new', error: null };
    return { data: null, error: null };
  });
});

it('suggests the venues near me', async () => {
  granted();
  await renderPicker();
  await fireEvent.press(screen.getByRole('button', { name: t('venues.picker.open') }));
  await fireEvent.press(await screen.findByText('Bar Marsella'));
  expect(rpc).toHaveBeenCalledWith('venues_near', { lng: 2.17, lat: 41.38, radius_m: 300 });
  expect(onChange).toHaveBeenLastCalledWith({ id: 'v1', name: 'Bar Marsella' });
  expect(screen.getByText(t('venues.picker.at', { name: 'Bar Marsella' }))).toBeOnTheScreen();
  expect(supabase.functions.invoke).toHaveBeenCalledWith(
    'venues-sync',
    expect.objectContaining({ body: expect.any(Object) }),
  );
});

it('finds a venue by name', async () => {
  granted();
  await renderPicker();
  await fireEvent.press(screen.getByRole('button', { name: t('venues.picker.open') }));
  await fireEvent.changeText(screen.getByLabelText(t('venues.picker.search')), 'garage');
  await fireEvent.press(await screen.findByText('Garage Beer Co.'));
  expect(rpc).toHaveBeenCalledWith('search_venues', { q: 'garage', lng: 2.17, lat: 41.38 });
  expect(onChange).toHaveBeenLastCalledWith({ id: 'v2', name: 'Garage Beer Co.' });
});

it('only offers to search when I deny the location', async () => {
  (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'denied' });
  await renderPicker();
  await fireEvent.press(screen.getByRole('button', { name: t('venues.picker.open') }));
  expect(await screen.findByText(t('venues.picker.noLocation'))).toBeOnTheScreen();
  expect(rpc).not.toHaveBeenCalledWith('venues_near', expect.anything());
  expect(screen.queryByRole('button', { name: t('venues.picker.createHere', { name: 'x' }) })).toBeNull();
});

it('creates the venue where I am when it is not there', async () => {
  granted();
  await renderPicker();
  await fireEvent.press(screen.getByRole('button', { name: t('venues.picker.open') }));
  await fireEvent.changeText(screen.getByLabelText(t('venues.picker.search')), 'La Cerve');
  await fireEvent.press(
    await screen.findByRole('button', { name: t('venues.picker.createHere', { name: 'La Cerve' }) }),
  );
  expect(rpc).toHaveBeenCalledWith('create_venue', { name: 'La Cerve', lng: 2.17, lat: 41.38 });
  await waitFor(() => expect(onChange).toHaveBeenLastCalledWith({ id: 'v-new', name: 'La Cerve' }));
});

it('uses the existing venue when one with that name is right there', async () => {
  granted();
  rpc.mockImplementation(async (fn: string) =>
    fn === 'create_venue'
      ? { data: null, error: { message: 'venue_exists', details: 'v1' } }
      : { data: [], error: null },
  );
  await renderPicker();
  await fireEvent.press(screen.getByRole('button', { name: t('venues.picker.open') }));
  await fireEvent.changeText(screen.getByLabelText(t('venues.picker.search')), 'Bar Marsela');
  await fireEvent.press(
    await screen.findByRole('button', { name: t('venues.picker.createHere', { name: 'Bar Marsela' }) }),
  );
  await waitFor(() => expect(onChange).toHaveBeenLastCalledWith({ id: 'v1', name: 'Bar Marsela' }));
});

it('takes the venue off', async () => {
  await renderPicker({ id: 'v1', name: 'Bar Marsella' });
  await fireEvent.press(screen.getByRole('button', { name: t('venues.picker.remove') }));
  expect(onChange).toHaveBeenLastCalledWith(null);
});
