import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';

import { Text } from 'react-native';

import { i18n } from '@/shared/i18n';
import { supabase } from '@/shared/lib/supabase';

import { PostComments } from '..';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/shared/lib/supabase', () => ({
  supabase: {
    rpc: jest.fn(),
    storage: { from: () => ({ getPublicUrl: (p: string) => ({ data: { publicUrl: `https://cdn/${p}` } }) }) },
  },
}));

const t = (key: string, options?: object) => i18n.t(key as never, options as never) as unknown as string;
const rpc = supabase.rpc as jest.Mock;
type Row = {
  id: string;
  parent_id: string | null;
  author_id: string;
  username: string;
  display_name: string | null;
  avatar_path: null;
  body: string;
  created_at: string;
  can_delete: boolean;
};
let comments: Row[] = [];
const c = (id: string, body: string, extra: Partial<Row> = {}): Row => ({
  id,
  parent_id: null,
  author_id: 'user-b',
  username: 'bea',
  display_name: 'Bea',
  avatar_path: null,
  body,
  created_at: '2026-11-28T10:00:00Z',
  can_delete: false,
  ...extra,
});

async function renderComments(renderCommentActions?: (comment: { id: string }) => React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const invalidate = jest.spyOn(client, 'invalidateQueries');
  await render(
    <QueryClientProvider client={client}>
      <PostComments postId="p1" renderCommentActions={renderCommentActions} />
    </QueryClientProvider>,
  );
  return { invalidate };
}

beforeAll(() => i18n.changeLanguage('ca'));
beforeEach(() => {
  jest.clearAllMocks();
  comments = [
    c('c1', 'Salut!'),
    c('c2', 'Jo també', {
      parent_id: 'c1',
      author_id: 'user-a',
      username: 'anna',
      display_name: null,
      can_delete: true,
    }),
  ];
  rpc.mockImplementation(async (fn: string, args: Record<string, unknown>) => {
    if (fn === 'post_comments') return { data: comments, error: null };
    if (fn === 'add_comment') {
      comments = [
        ...comments,
        c('new', String(args.body), { parent_id: (args.parent_id as string) ?? null }),
      ];
      return { data: 'new', error: null };
    }
    if (fn === 'delete_comment') {
      comments = comments.filter((x) => x.id !== args.comment_id && x.parent_id !== args.comment_id);
      return { data: null, error: null };
    }
    return { data: null, error: null };
  });
});

it('lists the comments with replies under their parent', async () => {
  await renderComments();
  expect(await screen.findByText('Salut!')).toBeOnTheScreen();
  expect(within(screen.getByTestId('replies-c1')).getByText('Jo també')).toBeOnTheScreen();
});

it('shows extra actions on every comment (e.g. report)', async () => {
  await renderComments((comment) => <Text>{`report ${comment.id}`}</Text>);
  expect(await screen.findByText('report c1')).toBeOnTheScreen();
  expect(screen.getByText('report c2')).toBeOnTheScreen();
});

it('sends a comment and clears the field', async () => {
  const { invalidate } = await renderComments();
  await screen.findByText('Salut!');
  const input = screen.getByLabelText(t('feed.comments.placeholder'));
  expect(screen.getByRole('button', { name: t('feed.comments.send') })).toBeDisabled();
  await fireEvent.changeText(input, '  Bona!  ');
  await fireEvent.press(screen.getByRole('button', { name: t('feed.comments.send') }));
  expect(rpc).toHaveBeenCalledWith('add_comment', { post_id: 'p1', body: 'Bona!' });
  expect(await screen.findByText('Bona!')).toBeOnTheScreen();
  expect(input.props.value).toBe('');
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ['posts', 'feed'] });
});

it('replies to a comment', async () => {
  await renderComments();
  await fireEvent.press((await screen.findAllByRole('button', { name: t('feed.comments.reply') }))[0]!);
  expect(screen.getByText(t('feed.comments.replyingTo', { name: 'Bea' }))).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText(t('feed.comments.placeholder')), 'Hola');
  await fireEvent.press(screen.getByRole('button', { name: t('feed.comments.send') }));
  expect(rpc).toHaveBeenCalledWith('add_comment', { post_id: 'p1', body: 'Hola', parent_id: 'c1' });
});

it('offers no reply button on replies', async () => {
  await renderComments();
  await screen.findByText('Salut!');
  expect(screen.getAllByRole('button', { name: t('feed.comments.reply') })).toHaveLength(1);
});

it('deletes a comment I may delete, after confirming', async () => {
  await renderComments();
  await screen.findByText('Jo també');
  const deletes = screen.getAllByRole('button', { name: t('feed.comments.delete') });
  expect(deletes).toHaveLength(1); // only c2 can be deleted
  await fireEvent.press(deletes[0]!);
  expect(rpc).not.toHaveBeenCalledWith('delete_comment', expect.anything());
  await fireEvent.press(screen.getByRole('button', { name: t('feed.comments.deleteYes') }));
  expect(rpc).toHaveBeenCalledWith('delete_comment', { comment_id: 'c2' });
  await waitFor(() => expect(screen.queryByText('Jo també')).toBeNull());
});

it('says when there are no comments yet', async () => {
  comments = [];
  await renderComments();
  expect(await screen.findByText(t('feed.comments.empty'))).toBeOnTheScreen();
});
