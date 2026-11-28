import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';

import { i18n } from '@/shared/i18n';
import { supabase } from '@/shared/lib/supabase';

import { MyTag } from '..';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn() } }));
const mockMaybeSingle = jest.fn();
jest.mock('@/shared/lib/supabase', () => ({
  supabase: {
    rpc: jest.fn(),
    from: jest.fn(() => ({ select: () => ({ eq: () => ({ maybeSingle: mockMaybeSingle }) }) })),
  },
}));

const t = (key: string, options?: object) => i18n.t(key as never, options as never) as unknown as string;
const rpc = supabase.rpc as jest.Mock;
let tags = [
  { id: 'me', username: 'jo', display_name: 'Jo', avatar_path: null },
  { id: 'user-c', username: 'carles', display_name: 'Carles', avatar_path: null },
];

async function renderTag(renderMeToo = jest.fn(() => <Text>me too</Text>)) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const invalidate = jest.spyOn(client, 'invalidateQueries');
  await render(
    <QueryClientProvider client={client}>
      <MyTag postId="p1" authorId="user-a" userId="me" renderMeToo={renderMeToo} />
    </QueryClientProvider>,
  );
  return { invalidate, renderMeToo };
}

beforeAll(() => i18n.changeLanguage('ca'));
beforeEach(() => {
  jest.clearAllMocks();
  tags = [
    { id: 'me', username: 'jo', display_name: 'Jo', avatar_path: null },
    { id: 'user-c', username: 'carles', display_name: 'Carles', avatar_path: null },
  ];
  rpc.mockImplementation(async (fn: string) => {
    if (fn === 'post_tags_of') return { data: tags, error: null };
    if (fn === 'remove_my_tag') {
      tags = tags.filter((x) => x.id !== 'me');
      return { data: null, error: null };
    }
    return { data: null, error: null };
  });
  mockMaybeSingle.mockResolvedValue({
    data: { id: 'user-a', username: 'anna', display_name: 'Anna', avatar_path: null },
    error: null,
  });
});

it('offers "me too" with the author and the others tagged, not me', async () => {
  const { renderMeToo } = await renderTag();
  expect(await screen.findByText('me too')).toBeOnTheScreen();
  await waitFor(() =>
    expect(renderMeToo).toHaveBeenLastCalledWith([
      { id: 'user-a', username: 'anna', displayName: 'Anna', avatarPath: null },
      { id: 'user-c', username: 'carles', displayName: 'Carles', avatarPath: null },
    ]),
  );
});

it('takes me out of the tags after confirming', async () => {
  const { invalidate } = await renderTag();
  await fireEvent.press(await screen.findByRole('button', { name: t('feed.tagged.remove') }));
  expect(rpc).not.toHaveBeenCalledWith('remove_my_tag', expect.anything());
  await fireEvent.press(screen.getByRole('button', { name: t('feed.tagged.removeYes') }));
  expect(rpc).toHaveBeenCalledWith('remove_my_tag', { post_id: 'p1' });
  await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: ['posts'] }));
  await waitFor(() => expect(screen.queryByText('me too')).toBeNull());
});

it('shows nothing when I am not tagged', async () => {
  tags = [{ id: 'user-c', username: 'carles', display_name: 'Carles', avatar_path: null }];
  await renderTag();
  await waitFor(() => expect(rpc).toHaveBeenCalledWith('post_tags_of', { post_id: 'p1' }));
  expect(screen.queryByRole('button', { name: t('feed.tagged.remove') })).toBeNull();
});
