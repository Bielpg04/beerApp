import AsyncStorage from '@react-native-async-storage/async-storage';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';

import { i18n } from '@/shared/i18n';
import { supabase } from '@/shared/lib/supabase';

import { SearchScreen } from '..';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/shared/lib/supabase', () => ({
  supabase: {
    rpc: jest.fn(),
    storage: { from: () => ({ getPublicUrl: (p: string) => ({ data: { publicUrl: `https://cdn/${p}` } }) }) },
  },
}));

const t = (key: string, options?: object) => i18n.t(key as never, options as never) as unknown as string;
const rpc = supabase.rpc as jest.Mock;
const person = {
  kind: 'person',
  id: 'user-b',
  title: 'Biel Palomar',
  subtitle: '@biel',
  image: null,
  relationship: 'none',
};
const beer = {
  kind: 'beer',
  id: 'beer-1',
  title: 'Estrella Damm',
  subtitle: 'Damm',
  image: null,
  relationship: null,
};

async function renderSearch() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  await render(
    <QueryClientProvider client={client}>
      <SearchScreen />
    </QueryClientProvider>,
  );
}

const input = () => screen.getByLabelText(t('search.label'));

beforeAll(() => i18n.changeLanguage('ca'));
beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  rpc.mockImplementation(async (fn: string, args: { scope?: string }) => {
    if (fn === 'search') {
      const all = [person, beer];
      const rows = args.scope === 'people' ? [person] : args.scope === 'beers' ? [beer] : all;
      return { data: rows, error: null };
    }
    return { data: null, error: null };
  });
});

it('shows people and beers while I type', async () => {
  await renderSearch();
  await fireEvent.changeText(input(), 'bi');
  expect(await screen.findByText('Biel Palomar')).toBeOnTheScreen();
  expect(screen.getByText('Estrella Damm')).toBeOnTheScreen();
  expect(rpc).toHaveBeenCalledWith('search', { q: 'bi', scope: 'all' });
});

it('narrows to people or beers with the tabs', async () => {
  await renderSearch();
  await fireEvent.changeText(input(), 'bi');
  await screen.findByText('Biel Palomar');
  await fireEvent.press(screen.getByRole('tab', { name: t('search.tabs.beers') }));
  await waitFor(() => expect(rpc).toHaveBeenLastCalledWith('search', { q: 'bi', scope: 'beers' }));
  // the previous results stay on screen while the new ones load
  await waitFor(() => expect(screen.queryByText('Biel Palomar')).toBeNull());
  expect(screen.getByText('Estrella Damm')).toBeOnTheScreen();
});

it('opens a beer and a person', async () => {
  await renderSearch();
  await fireEvent.changeText(input(), 'bi');
  await fireEvent.press(await screen.findByText('Estrella Damm'));
  expect(router.push).toHaveBeenCalledWith('/beer/beer-1');
  await fireEvent.press(screen.getByText('Biel Palomar'));
  expect(router.push).toHaveBeenCalledWith('/user/user-b');
});

it('adds a person as a friend straight from the results', async () => {
  await renderSearch();
  await fireEvent.changeText(input(), 'bi');
  await fireEvent.press(await screen.findByRole('button', { name: t('social.friendship.add') }));
  expect(rpc).toHaveBeenCalledWith('send_friend_request', { user_id: 'user-b' });
});

it('remembers what I opened and offers it when the field is empty', async () => {
  await renderSearch();
  await fireEvent.changeText(input(), 'estrella');
  await fireEvent.press(await screen.findByText('Estrella Damm'));
  await fireEvent.changeText(input(), '');
  expect(await screen.findByText(t('search.recent'))).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'estrella' }));
  expect(input().props.value).toBe('estrella');
});

it('offers to add a beer when nothing matches', async () => {
  rpc.mockResolvedValue({ data: [], error: null });
  await renderSearch();
  await fireEvent.changeText(input(), 'zzz beer');
  expect(await screen.findByText(t('search.empty'))).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: t('beers.new.add') }));
  expect(router.push).toHaveBeenCalledWith('/beer/new?name=zzz%20beer');
});
