import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { i18n } from '@/shared/i18n';
import { supabase } from '@/shared/lib/supabase';

import { ReportButton, ReportsAdminLink, ReportsScreen } from '..';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/shared/lib/supabase', () => ({ supabase: { rpc: jest.fn() } }));

const t = (key: string, options?: object) => i18n.t(key as never, options as never) as unknown as string;
const rpc = supabase.rpc as jest.Mock;

const reports = [
  {
    target_type: 'post',
    target_id: 'p1',
    reports: 2,
    reasons: ['inappropriate', 'spam'],
    details: ['sells stuff'],
    first_reported_at: '2026-12-05T10:00:00Z',
    author_id: 'a1',
    author_username: 'anna',
    content: 'buy my stuff',
    beer_name: 'Moritz',
    post_id: 'p1',
  },
  {
    target_type: 'user',
    target_id: 'u9',
    reports: 1,
    reasons: ['other'],
    details: [],
    first_reported_at: '2026-12-05T11:00:00Z',
    author_id: 'u9',
    author_username: 'troll',
    content: null,
    beer_name: null,
    post_id: null,
  },
];

async function renderUi(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  await render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

beforeAll(() => i18n.changeLanguage('ca'));
beforeEach(() => {
  jest.clearAllMocks();
  rpc.mockImplementation(async (fn: string) => {
    if (fn === 'open_reports') return { data: reports, error: null };
    if (fn === 'am_i_admin') return { data: true, error: null };
    return { data: null, error: null };
  });
});

it('reports a post with a reason and details, then thanks me and suggests blocking', async () => {
  await renderUi(<ReportButton targetType="post" targetId="p1" />);
  await fireEvent.press(screen.getByRole('button', { name: t('moderation.report.open') }));
  await fireEvent.press(screen.getByRole('radio', { name: t('moderation.reasons.spam') }));
  await fireEvent.changeText(screen.getByLabelText(t('moderation.report.details')), 'sells stuff');
  await fireEvent.press(screen.getByRole('button', { name: t('moderation.report.send') }));
  await waitFor(() =>
    expect(rpc).toHaveBeenCalledWith('report_content', {
      target_type: 'post',
      target_id: 'p1',
      reason: 'spam',
      details: 'sells stuff',
    }),
  );
  expect(await screen.findByText(t('moderation.report.thanks'))).toBeOnTheScreen();
  expect(screen.getByText(t('moderation.report.blockHint'))).toBeOnTheScreen();
});

it('needs a reason before sending', async () => {
  await renderUi(<ReportButton targetType="comment" targetId="c1" />);
  await fireEvent.press(screen.getByRole('button', { name: t('moderation.report.open') }));
  expect(screen.getByRole('button', { name: t('moderation.report.send') })).toBeDisabled();
});

it('says when the report could not be sent', async () => {
  rpc.mockResolvedValue({ data: null, error: new Error('offline') });
  await renderUi(<ReportButton targetType="user" targetId="u2" />);
  await fireEvent.press(screen.getByRole('button', { name: t('moderation.report.open') }));
  await fireEvent.press(screen.getByRole('radio', { name: t('moderation.reasons.other') }));
  await fireEvent.press(screen.getByRole('button', { name: t('moderation.report.send') }));
  expect(await screen.findByText(t('auth.errors.generic'))).toBeOnTheScreen();
});

it('lists what was reported, grouped, for admins', async () => {
  await renderUi(<ReportsScreen />);
  expect(await screen.findByText('buy my stuff')).toBeOnTheScreen();
  expect(
    screen.getByText(`${t('moderation.admin.type.post')} · ${t('moderation.admin.count', { count: 2 })}`),
  ).toBeOnTheScreen();
  expect(
    screen.getByText([t('moderation.reasons.inappropriate'), t('moderation.reasons.spam')].join(' · ')),
  ).toBeOnTheScreen();
  expect(screen.getByText('“sells stuff”')).toBeOnTheScreen();
});

it('deletes reported content after confirming', async () => {
  await renderUi(<ReportsScreen />);
  await fireEvent.press(
    (await screen.findAllByRole('button', { name: t('moderation.admin.delete') })).at(0)!,
  );
  await fireEvent.press(screen.getByRole('button', { name: t('moderation.admin.deleteConfirmYes') }));
  await waitFor(() =>
    expect(rpc).toHaveBeenCalledWith('resolve_report', {
      target_type: 'post',
      target_id: 'p1',
      action: 'delete',
    }),
  );
});

it('dismisses a report; users can only be dismissed', async () => {
  await renderUi(<ReportsScreen />);
  await screen.findByText('buy my stuff');
  expect(screen.getAllByRole('button', { name: t('moderation.admin.delete') })).toHaveLength(1);
  await fireEvent.press(screen.getAllByRole('button', { name: t('moderation.admin.dismiss') }).at(1)!);
  await waitFor(() =>
    expect(rpc).toHaveBeenCalledWith('resolve_report', {
      target_type: 'user',
      target_id: 'u9',
      action: 'dismiss',
    }),
  );
});

it('shows the admin link only to admins', async () => {
  await renderUi(<ReportsAdminLink />);
  expect(await screen.findByRole('button', { name: t('moderation.admin.title') })).toBeOnTheScreen();
});

it('hides the admin link from everyone else', async () => {
  rpc.mockResolvedValue({ data: false, error: null });
  await renderUi(<ReportsAdminLink />);
  await waitFor(() => expect(rpc).toHaveBeenCalledWith('am_i_admin'));
  expect(screen.queryByRole('button', { name: t('moderation.admin.title') })).toBeNull();
});
