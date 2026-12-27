import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { i18n } from '@/shared/i18n';

import { BeerScreen, beerKey, type Beer } from '..';

jest.mock('@/shared/lib/supabase', () => ({ supabase: { rpc: jest.fn(), from: jest.fn() } }));

const t = (key: string, options?: object) => i18n.t(key as never, options as never) as unknown as string;

const ID = '3f2b8c1e-5d4a-4e6f-9a7b-1c2d3e4f5a6b';

const westmalle: Beer = {
  id: ID,
  name: 'Westmalle Tripel',
  brand: 'Westmalle',
  abv: 9.5,
  country: 'BE',
  imageUrl: 'https://img/x.jpg',
  styleCode: 'trappist',
  brewery: { name: 'Brouwerij Westmalle', city: 'Westmalle' },
  pending: false,
};

async function renderWith(beer: Beer | null) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  client.setQueryData(beerKey(ID), beer);
  await render(
    <QueryClientProvider client={client}>
      <BeerScreen id={ID} />
    </QueryClientProvider>,
  );
}

beforeAll(() => i18n.changeLanguage('ca'));

it('shows everything we know about a beer', async () => {
  await renderWith(westmalle);
  expect(screen.getByText('Westmalle Tripel')).toBeOnTheScreen();
  expect(screen.getByText('Westmalle')).toBeOnTheScreen();
  expect(screen.getByText('Brouwerij Westmalle · Westmalle')).toBeOnTheScreen();
  expect(screen.getByText(t('beers.styles.trappist'))).toBeOnTheScreen();
  expect(screen.getByText('9,5 %')).toBeOnTheScreen();
  expect(screen.getByText('🇧🇪 Bèlgica')).toBeOnTheScreen();
  expect(screen.getByText(t('beers.source'))).toBeOnTheScreen();
  expect(screen.getByLabelText(t('beers.imageLabel', { name: 'Westmalle Tripel' }))).toBeOnTheScreen();
});

it('copes with a beer that only has a name and a brand', async () => {
  await renderWith({
    ...westmalle,
    abv: null,
    styleCode: null,
    brewery: null,
    imageUrl: null,
    country: null,
  });
  expect(screen.getByText('—')).toBeOnTheScreen();
  expect(screen.queryByText(t('beers.brewery'))).toBeNull();
  expect(screen.queryByText(t('beers.style'))).toBeNull();
  expect(screen.queryByText(t('beers.country'))).toBeNull();
  expect(screen.getByText('🍺')).toBeOnTheScreen();
});

it('shows a country outside Europe by its flag and code', async () => {
  await renderWith({ ...westmalle, country: 'JP' });
  expect(screen.getByText('🇯🇵 Japó')).toBeOnTheScreen();
});

it('marks a beer I added that is pending review', async () => {
  await renderWith({ ...westmalle, pending: true });
  expect(screen.getByText(t('beers.new.pending'))).toBeOnTheScreen();
});

it('does not mark approved beers', async () => {
  await renderWith(westmalle);
  expect(screen.queryByText(t('beers.new.pending'))).toBeNull();
});

it('says so when the beer does not exist', async () => {
  await renderWith(null);
  expect(screen.getByText(t('beers.notFound'))).toBeOnTheScreen();
});

it('says the beer does not exist when the id in the link is not a valid id', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const { supabase } = jest.requireMock('@/shared/lib/supabase');
  supabase.rpc.mockClear();
  // What Postgres answers for a uuid argument that is not one.
  supabase.rpc.mockResolvedValue({
    data: null,
    error: { code: '22P02', message: 'invalid input syntax for type uuid: "not-a-beer"' },
  });
  await render(
    <QueryClientProvider client={client}>
      <BeerScreen id="not-a-beer" />
    </QueryClientProvider>,
  );
  expect(await screen.findByText(t('beers.notFound'))).toBeOnTheScreen();
  expect(supabase.rpc).not.toHaveBeenCalled();
  supabase.rpc.mockReset();
});

it('offers a retry when loading fails', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const { supabase } = jest.requireMock('@/shared/lib/supabase');
  supabase.rpc.mockResolvedValueOnce({ data: null, error: new Error('offline') });
  supabase.rpc.mockResolvedValueOnce({ data: null, error: null });
  await render(
    <QueryClientProvider client={client}>
      <BeerScreen id={ID} />
    </QueryClientProvider>,
  );
  fireEvent.press(await screen.findByRole('button', { name: t('common.retry') }));
  expect(await screen.findByText(t('beers.notFound'))).toBeOnTheScreen();
});

it('falls back to the placeholder when the image cannot be loaded', async () => {
  await renderWith(westmalle);
  fireEvent(screen.getByLabelText(t('beers.imageLabel', { name: 'Westmalle Tripel' })), 'error', {
    nativeEvent: { error: 'HTTP 404' },
  });
  expect(await screen.findByText('🍺')).toBeOnTheScreen();
});
