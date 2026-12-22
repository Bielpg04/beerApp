import AsyncStorage from '@react-native-async-storage/async-storage';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';

import { i18n } from '@/shared/i18n';
import { supabase } from '@/shared/lib/supabase';

import { HelpMenuCard, MenuUpdateScreen, VenueMenu } from '..';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn() } }));
jest.mock('@/shared/lib/supabase', () => ({ supabase: { rpc: jest.fn() } }));

const t = (key: string, options?: object) => i18n.t(key as never, options as never) as unknown as string;
const rpc = supabase.rpc as jest.Mock;
const item = {
  beer_id: 'b1',
  beer_name: 'Moritz',
  beer_brand: 'Moritz',
  serving: 'tap',
  yes_votes: 3,
  no_votes: 0,
  last_confirmed_at: '2026-12-01T10:00:00Z',
  my_vote: null,
  median_price: 3.5,
  currency: 'EUR',
  volume_ml: 500,
  price_updated_at: '2026-12-01T10:00:00Z',
};

async function renderUi(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const invalidate = jest.spyOn(client, 'invalidateQueries');
  await render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
  return { invalidate };
}

beforeAll(() => i18n.changeLanguage('ca'));
beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  rpc.mockImplementation(async (fn: string) => {
    if (fn === 'venue_menu') return { data: [item], error: null };
    if (fn === 'search_beers')
      return {
        data: [
          {
            id: 'b2',
            name: 'Estrella Damm',
            brand: 'Damm',
            image_thumb_url: null,
            abv: 5.4,
            style_code: null,
          },
        ],
        error: null,
      };
    return { data: null, error: null };
  });
});

describe('VenueMenu', () => {
  it('lists what they have, with the median price', async () => {
    await renderUi(
      <VenueMenu
        venueId="v1"
        items={[{ ...item, my_vote: null }].map((i) => ({
          beerId: i.beer_id,
          beerName: i.beer_name,
          serving: 'tap' as const,
          yesVotes: 3,
          noVotes: 0,
          myVote: null,
          medianPrice: 3.5,
          currency: 'EUR',
          volumeMl: 500,
          priceUpdatedAt: i.price_updated_at,
          lastConfirmedAt: i.last_confirmed_at,
        }))}
      />,
    );
    expect(screen.getByText('Moritz')).toBeOnTheScreen();
    expect(screen.getByText(/3,50/)).toBeOnTheScreen();
  });

  it('says when nobody has said what they have', async () => {
    await renderUi(<VenueMenu venueId="v1" items={[]} />);
    expect(screen.getByText(t('venues.menu.empty'))).toBeOnTheScreen();
  });
});

describe('MenuUpdateScreen', () => {
  it('confirms or denies the known beers', async () => {
    const { invalidate } = await renderUi(<MenuUpdateScreen venueId="v1" />);
    await fireEvent.press(
      await screen.findByRole('button', { name: t('venues.menu.no', { name: 'Moritz' }) }),
    );
    expect(rpc).toHaveBeenCalledWith('report_venue_beer', {
      venue_id: 'v1',
      beer_id: 'b1',
      serving: 'tap',
      available: false,
    });
    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: ['venues'] }));
  });

  it('adds a beer they have', async () => {
    await renderUi(<MenuUpdateScreen venueId="v1" />);
    await fireEvent.changeText(await screen.findByLabelText(t('venues.menu.addSearch')), 'estrella');
    await fireEvent.press(await screen.findByRole('button', { name: 'Estrella Damm, Damm' }));
    await fireEvent.press(screen.getByRole('radio', { name: t('posts.serving.bottle') }));
    await fireEvent.press(screen.getByRole('button', { name: t('venues.menu.addYes') }));
    expect(rpc).toHaveBeenCalledWith('report_venue_beer', {
      venue_id: 'v1',
      beer_id: 'b2',
      serving: 'bottle',
      available: true,
    });
  });

  it('reports the price of the beer I drank', async () => {
    await renderUi(<MenuUpdateScreen venueId="v1" beerId="b1" beerName="Moritz" serving="tap" />);
    await fireEvent.changeText(
      await screen.findByLabelText(t('venues.menu.price', { name: 'Moritz' })),
      '4,20',
    );
    await fireEvent.press(screen.getByRole('button', { name: t('venues.menu.savePrice') }));
    expect(rpc).toHaveBeenCalledWith('report_price', {
      venue_id: 'v1',
      beer_id: 'b1',
      serving: 'tap',
      price: 4.2,
      currency: 'EUR',
    });
    expect(await screen.findByText(t('venues.menu.thanks'))).toBeOnTheScreen();
  });
});

describe('HelpMenuCard', () => {
  it('only shows for a post from the last 24 hours', async () => {
    await renderUi(
      <HelpMenuCard
        createdAt="2026-01-01T00:00:00Z"
        postId="p2"
        venueId="v1"
        venueName="Bar"
        beerId="b1"
        beerName="Moritz"
        serving="tap"
      />,
    );
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByRole('button', { name: t('venues.menu.help') })).toBeNull();
  });

  it('opens the menu update for the beer I just logged', async () => {
    await renderUi(
      <HelpMenuCard
        createdAt={new Date().toISOString()}
        postId="p1"
        venueId="v1"
        venueName="Bar Marsella"
        beerId="b1"
        beerName="Moritz"
        serving="tap"
      />,
    );
    await fireEvent.press(await screen.findByRole('button', { name: t('venues.menu.help') }));
    expect(router.push).toHaveBeenCalledWith('/venue/v1/update?beer=b1&name=Moritz&serving=tap');
  });

  it('can be dismissed for that post and stays dismissed', async () => {
    await renderUi(
      <HelpMenuCard
        createdAt={new Date().toISOString()}
        postId="p1"
        venueId="v1"
        venueName="Bar Marsella"
        beerId="b1"
        beerName="Moritz"
        serving="tap"
      />,
    );
    await fireEvent.press(await screen.findByRole('button', { name: t('venues.menu.notNow') }));
    await waitFor(() => expect(screen.queryByRole('button', { name: t('venues.menu.help') })).toBeNull());
    await renderUi(
      <HelpMenuCard
        createdAt={new Date().toISOString()}
        postId="p1"
        venueId="v1"
        venueName="Bar Marsella"
        beerId="b1"
        beerName="Moritz"
        serving="tap"
      />,
    );
    await waitFor(() => expect(screen.queryByRole('button', { name: t('venues.menu.help') })).toBeNull());
  });
});
