import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { VisitedVenuesMap } from '..';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/shared/lib/supabase', () => ({ supabase: {} }));

it('lists the bars on the map and opens one', async () => {
  await render(
    <VisitedVenuesMap venues={[{ id: 'v1', name: 'Bar Marsella', count: 3, lng: 2.17, lat: 41.38 }]} />,
  );
  await fireEvent.press(screen.getByText('Bar Marsella'));
  expect(router.push).toHaveBeenCalledWith('/venue/v1');
});
