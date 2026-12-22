import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';

import { i18n } from '@/shared/i18n';
import { supabase } from '@/shared/lib/supabase';

import { FriendPicker, type Person } from '..';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/shared/lib/supabase', () => ({
  supabase: {
    rpc: jest.fn(),
    storage: { from: () => ({ getPublicUrl: (p: string) => ({ data: { publicUrl: `https://cdn/${p}` } }) }) },
  },
}));

const t = (key: string, options?: object) => i18n.t(key as never, options as never) as unknown as string;
const friend = (id: string, name: string) => ({
  id,
  username: name.toLowerCase(),
  display_name: name,
  avatar_path: null,
  since: null,
});
const onChange = jest.fn();

function Harness({ initial = [] as Person[] }) {
  const [value, setValue] = useState<Person[]>(initial);
  return (
    <FriendPicker
      value={value}
      onChange={(next) => {
        onChange(next);
        setValue(next);
      }}
    />
  );
}

async function renderPicker(initial: Person[] = []) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  await render(
    <QueryClientProvider client={client}>
      <Harness initial={initial} />
    </QueryClientProvider>,
  );
}

beforeAll(() => i18n.changeLanguage('ca'));
beforeEach(() => {
  jest.clearAllMocks();
  (supabase.rpc as jest.Mock).mockResolvedValue({
    data: [friend('b', 'Bea'), friend('c', 'Carles')],
    error: null,
  });
});

it('picks friends from my list and shows them', async () => {
  await renderPicker();
  await fireEvent.press(screen.getByRole('button', { name: t('social.tags.add') }));
  await fireEvent.press(await screen.findByRole('checkbox', { name: 'Bea' }));
  expect(onChange).toHaveBeenLastCalledWith([expect.objectContaining({ id: 'b', displayName: 'Bea' })]);
  await fireEvent.press(screen.getByRole('button', { name: t('social.tags.done') }));
  expect(screen.getByText(t('social.tags.with', { names: 'Bea' }))).toBeOnTheScreen();
});

it('filters the list while typing and unpicks a friend', async () => {
  await renderPicker([{ id: 'b', username: 'bea', displayName: 'Bea', avatarPath: null }]);
  await fireEvent.press(screen.getByRole('button', { name: t('social.tags.add') }));
  await fireEvent.changeText(screen.getByLabelText(t('social.tags.filter')), 'car');
  expect(await screen.findByRole('checkbox', { name: 'Carles' })).toBeOnTheScreen();
  expect(screen.queryByRole('checkbox', { name: 'Bea' })).toBeNull();
  await fireEvent.changeText(screen.getByLabelText(t('social.tags.filter')), '');
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Bea' }));
  expect(onChange).toHaveBeenLastCalledWith([]);
});

it('says when I have no friends to tag', async () => {
  (supabase.rpc as jest.Mock).mockResolvedValue({ data: [], error: null });
  await renderPicker();
  await fireEvent.press(screen.getByRole('button', { name: t('social.tags.add') }));
  expect(await screen.findByText(t('social.tags.noFriends'))).toBeOnTheScreen();
});
