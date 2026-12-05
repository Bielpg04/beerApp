import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as Sharing from 'expo-sharing';

import { i18n } from '@/shared/i18n';
import { supabase } from '@/shared/lib/supabase';

import { DeleteAccountButton, ExportDataButton } from '..';

jest.mock('@/shared/lib/supabase', () => ({
  supabase: { rpc: jest.fn(), functions: { invoke: jest.fn() } },
}));
const mockWritten: { name: string; content: string }[] = [];
jest.mock('expo-file-system', () => ({
  Paths: { cache: '/cache' },
  File: class {
    uri: string;
    name: string;
    constructor(dir: string, name: string) {
      this.name = name;
      this.uri = `file://${dir}/${name}`;
    }
    create() {}
    write(content: string) {
      mockWritten.push({ name: this.name, content });
    }
  },
}));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(async () => undefined) }));

const t = (key: string, options?: object) => i18n.t(key as never, options as never) as unknown as string;
const rpc = supabase.rpc as jest.Mock;
const invoke = supabase.functions.invoke as jest.Mock;

async function renderUi(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  await render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

beforeAll(() => i18n.changeLanguage('ca'));
beforeEach(() => {
  jest.clearAllMocks();
  mockWritten.length = 0;
});

describe('delete my account', () => {
  it('asks first, explains it cannot be undone, then deletes and signs me out', async () => {
    invoke.mockResolvedValue({ data: { deleted: true, files: 3 }, error: null });
    const onDeleted = jest.fn();
    await renderUi(<DeleteAccountButton onDeleted={onDeleted} />);
    await fireEvent.press(screen.getByRole('button', { name: t('account.delete.open') }));
    expect(screen.getByText(t('account.delete.cannotUndo'))).toBeOnTheScreen();
    expect(invoke).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: t('account.delete.confirmYes') }));
    await waitFor(() => expect(onDeleted).toHaveBeenCalled());
    expect(invoke).toHaveBeenCalledWith('delete-account', { method: 'POST' });
  });

  it('keeps me signed in when it fails', async () => {
    invoke.mockResolvedValue({ data: null, error: new Error('down') });
    const onDeleted = jest.fn();
    await renderUi(<DeleteAccountButton onDeleted={onDeleted} />);
    await fireEvent.press(screen.getByRole('button', { name: t('account.delete.open') }));
    await fireEvent.press(screen.getByRole('button', { name: t('account.delete.confirmYes') }));
    expect(await screen.findByText(t('account.delete.error'))).toBeOnTheScreen();
    expect(onDeleted).not.toHaveBeenCalled();
  });
});

describe('download my data', () => {
  it('writes a JSON file with my data and opens the share sheet', async () => {
    rpc.mockResolvedValue({ data: { profile: { username: 'anna' }, posts: [] }, error: null });
    await renderUi(<ExportDataButton />);
    await fireEvent.press(screen.getByRole('button', { name: t('account.export.open') }));
    await waitFor(() => expect(Sharing.shareAsync).toHaveBeenCalled());
    expect(rpc).toHaveBeenCalledWith('export_my_data');
    expect(mockWritten).toHaveLength(1);
    expect(mockWritten[0]!.name).toMatch(/^beerapp-.*\.json$/);
    expect(JSON.parse(mockWritten[0]!.content)).toEqual({ profile: { username: 'anna' }, posts: [] });
    expect(Sharing.shareAsync).toHaveBeenCalledWith(expect.stringMatching(/\.json$/), {
      mimeType: 'application/json',
      dialogTitle: t('account.export.open'),
    });
  });

  it('says when it could not get the data', async () => {
    rpc.mockResolvedValue({ data: null, error: new Error('offline') });
    await renderUi(<ExportDataButton />);
    await fireEvent.press(screen.getByRole('button', { name: t('account.export.open') }));
    expect(await screen.findByText(t('account.export.error'))).toBeOnTheScreen();
    expect(Sharing.shareAsync).not.toHaveBeenCalled();
  });
});
