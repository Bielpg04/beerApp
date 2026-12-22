import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';

import { i18n } from '@/shared/i18n';
import { supabase } from '@/shared/lib/supabase';

import { AdminLink, PendingBeersScreen } from '..';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/shared/lib/supabase', () => ({ supabase: { rpc: jest.fn() } }));

const t = (key: string, options?: object) => i18n.t(key as never, options as never) as unknown as string;
const rpc = supabase.rpc as jest.Mock;
let pending: object[] = [];
const beer = (id: string, name: string, posts = 0) => ({
  id,
  name,
  brand: 'Marca',
  abv: null,
  barcodes: [],
  created_by_username: 'bea',
  created_at: '2026-11-28T10:00:00Z',
  post_count: posts,
});

async function renderUi(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  await render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

beforeAll(() => i18n.changeLanguage('ca'));
beforeEach(() => {
  jest.clearAllMocks();
  pending = [beer('r', 'Rossa'), beer('e', 'Estrela', 1)];
  rpc.mockImplementation(async (fn: string, args: { beer?: string; q?: string }) => {
    if (fn === 'pending_beers') return { data: pending, error: null };
    if (fn === 'am_i_admin') return { data: true, error: null };
    if (fn === 'search_beers')
      return {
        data: [
          {
            id: 'damm',
            name: 'Estrella Damm',
            brand: 'Damm',
            image_thumb_url: null,
            abv: 5.4,
            style_code: null,
          },
        ],
        error: null,
      };
    if (fn === 'review_beer') {
      pending = pending.filter((b) => (b as { id: string }).id !== args.beer);
      return { data: null, error: null };
    }
    return { data: null, error: null };
  });
});

it('lists the beers pending review with who added them', async () => {
  await renderUi(<PendingBeersScreen />);
  expect(await screen.findByText('Rossa')).toBeOnTheScreen();
  expect(screen.getAllByText(t('beers.review.by', { username: 'bea' }), { exact: false })).toHaveLength(2);
});

it('approves a beer', async () => {
  await renderUi(<PendingBeersScreen />);
  await screen.findByText('Rossa');
  await fireEvent.press(screen.getAllByRole('button', { name: t('beers.review.approve') })[0]!);
  expect(rpc).toHaveBeenCalledWith('review_beer', { beer: 'r', action: 'approve' });
  await waitFor(() => expect(screen.queryByText('Rossa')).toBeNull());
});

it('rejects only beers no post uses', async () => {
  await renderUi(<PendingBeersScreen />);
  await screen.findByText('Rossa');
  const rejects = screen.getAllByRole('button', { name: t('beers.review.reject') });
  expect(rejects[1]).toBeDisabled();
  await fireEvent.press(rejects[0]!);
  expect(rpc).toHaveBeenCalledWith('review_beer', { beer: 'r', action: 'reject' });
});

it('merges a duplicate into the beer I search for', async () => {
  await renderUi(<PendingBeersScreen />);
  await screen.findByText('Estrela');
  await fireEvent.press(screen.getAllByRole('button', { name: t('beers.review.merge') })[1]!);
  await fireEvent.changeText(screen.getByLabelText(t('beers.review.mergeSearch')), 'estrella');
  await fireEvent.press(await screen.findByRole('button', { name: 'Estrella Damm, Damm' }));
  expect(rpc).toHaveBeenCalledWith('review_beer', { beer: 'e', action: 'merge', merge_into: 'damm' });
});

it('shows the admin link only to admins', async () => {
  await renderUi(<AdminLink />);
  await fireEvent.press(await screen.findByRole('button', { name: t('beers.review.title') }));
  expect(router.push).toHaveBeenCalledWith('/admin/beers');
});

it('hides the admin link from everyone else', async () => {
  rpc.mockResolvedValue({ data: false, error: null });
  await renderUi(<AdminLink />);
  await waitFor(() => expect(rpc).toHaveBeenCalledWith('am_i_admin'));
  expect(screen.queryByRole('button')).toBeNull();
});
