import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { i18n } from '@/shared/i18n';
import { supabase } from '@/shared/lib/supabase';

import { ReactionBar, type ReactionType } from '..';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/shared/lib/supabase', () => ({ supabase: { rpc: jest.fn() } }));

const t = (key: string, options?: object) => i18n.t(key as never, options as never) as unknown as string;
const rpc = supabase.rpc as jest.Mock;

async function renderBar(
  myReaction: ReactionType | null,
  counts: Partial<Record<ReactionType, number>> = { cheers: 2 },
) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const invalidate = jest.spyOn(client, 'invalidateQueries');
  const onOpenList = jest.fn();
  await render(
    <QueryClientProvider client={client}>
      <ReactionBar postId="p1" counts={counts} myReaction={myReaction} onOpenList={onOpenList} />
    </QueryClientProvider>,
  );
  return { invalidate, onOpenList };
}

const main = () => screen.getByTestId('reaction-main');

beforeAll(() => i18n.changeLanguage('ca'));
beforeEach(() => jest.clearAllMocks());

it('cheers with one tap, counting it before the server answers', async () => {
  let resolve!: (v: unknown) => void;
  rpc.mockReturnValue(new Promise((r) => (resolve = r)));
  const { invalidate } = await renderBar(null);
  expect(screen.getByText('2')).toBeOnTheScreen();
  await fireEvent.press(main());
  expect(rpc).toHaveBeenCalledWith('react', { post_id: 'p1', type: 'cheers' });
  expect(screen.getByText('3')).toBeOnTheScreen();
  expect(main()).toBeSelected();
  resolve({ data: null, error: null });
  await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: ['posts', 'feed'] }));
});

it('takes my reaction back with another tap', async () => {
  rpc.mockResolvedValue({ data: null, error: null });
  await renderBar('cheers', { cheers: 2 });
  await fireEvent.press(main());
  expect(rpc).toHaveBeenCalledWith('react', { post_id: 'p1', type: null });
  expect(screen.getByText('1')).toBeOnTheScreen();
});

it('picks another reaction with a long press', async () => {
  rpc.mockResolvedValue({ data: null, error: null });
  await renderBar('cheers', { cheers: 1 });
  await fireEvent(main(), 'onLongPress');
  await fireEvent.press(screen.getByRole('button', { name: t('feed.reactions.fire') }));
  expect(rpc).toHaveBeenCalledWith('react', { post_id: 'p1', type: 'fire' });
  expect(screen.getByText('🔥')).toBeOnTheScreen();
  expect(screen.getByText('1')).toBeOnTheScreen(); // changed, not added
});

it('goes back and says so when it fails', async () => {
  rpc.mockResolvedValue({ data: null, error: { message: 'offline' } });
  await renderBar(null);
  await fireEvent.press(main());
  expect(await screen.findByText(t('feed.reactions.error'))).toBeOnTheScreen();
  expect(screen.getByText('2')).toBeOnTheScreen();
  expect(main()).not.toBeSelected();
});

it('opens the list of who reacted from the count', async () => {
  const { onOpenList } = await renderBar(null);
  await fireEvent.press(screen.getByRole('button', { name: t('feed.reactions.who', { count: 2 }) }));
  expect(onOpenList).toHaveBeenCalled();
});
