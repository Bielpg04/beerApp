import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { i18n } from '@/shared/i18n';

import { MeTooButton, usePostDraft } from '..';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

const t = (key: string, options?: object) => i18n.t(key as never, options as never) as unknown as string;
const anna = { id: 'user-a', username: 'anna', displayName: 'Anna', avatarPath: null };
const beer = { id: 'b1', name: 'X', brand: 'X', imageThumbUrl: null, abv: null, styleCode: null };

beforeAll(() => i18n.changeLanguage('ca'));
beforeEach(() => {
  jest.clearAllMocks();
  usePostDraft.getState().reset();
});

it('starts a draft with the date and the people, on the beer step', async () => {
  await render(<MeTooButton consumedAt="2026-11-27T20:00:00.000Z" people={[anna]} />);
  await fireEvent.press(screen.getByRole('button', { name: t('posts.meToo.open') }));
  expect(usePostDraft.getState()).toMatchObject({
    consumedAt: '2026-11-27T20:00:00.000Z',
    tagged: [anna],
    step: 'beer',
    beer: null,
  });
  expect(router.push).toHaveBeenCalledWith('/new-post');
});

it('asks before replacing a draft in progress', async () => {
  usePostDraft.getState().setBeer(beer);
  await render(<MeTooButton consumedAt="2026-11-27T20:00:00.000Z" people={[anna]} />);
  await fireEvent.press(screen.getByRole('button', { name: t('posts.meToo.open') }));
  expect(router.push).not.toHaveBeenCalled();
  expect(usePostDraft.getState().beer).toEqual(beer);
  await fireEvent.press(screen.getByRole('button', { name: t('posts.meToo.replaceYes') }));
  expect(usePostDraft.getState()).toMatchObject({ beer: null, tagged: [anna] });
  expect(router.push).toHaveBeenCalledWith('/new-post');
});
