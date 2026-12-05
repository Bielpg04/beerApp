import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { i18n } from '@/shared/i18n';
import { supabase } from '@/shared/lib/supabase';

import { NewBeerScreen } from '..';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn() } }));
jest.mock('@/shared/lib/supabase', () => ({ supabase: { rpc: jest.fn() } }));

const t = (key: string, options?: object) => i18n.t(key as never, options as never) as unknown as string;
const rpc = supabase.rpc as jest.Mock;
const onCreated = jest.fn();
const onPickExisting = jest.fn();

async function renderForm(props: Partial<React.ComponentProps<typeof NewBeerScreen>> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  await render(
    <QueryClientProvider client={client}>
      <NewBeerScreen onCreated={onCreated} onPickExisting={onPickExisting} {...props} />
    </QueryClientProvider>,
  );
}

const field = (key: string) => screen.getByLabelText(t(key));

beforeAll(() => i18n.changeLanguage('ca'));
beforeEach(() => {
  jest.clearAllMocks();
  rpc.mockImplementation(async (fn: string) => {
    if (fn === 'possible_duplicates')
      return {
        data: [{ id: 'damm', name: 'Estrella Damm', brand: 'Damm', image_thumb_url: null }],
        error: null,
      };
    if (fn === 'create_beer') return { data: 'new-beer', error: null };
    return { data: null, error: null };
  });
});

it('starts with the name or barcode it was given', async () => {
  await renderForm({ initialName: 'Rossa', initialBarcode: '5601234567892' });
  expect(field('beers.new.name').props.value).toBe('Rossa');
  expect(field('beers.new.barcode').props.value).toBe('5601234567892');
});

it('suggests possible duplicates while typing and lets me pick one', async () => {
  await renderForm();
  await fireEvent.changeText(field('beers.new.name'), 'Estrela');
  await fireEvent.changeText(field('beers.new.brand'), 'Damm');
  await waitFor(() => expect(screen.getByText(t('beers.new.duplicates'))).toBeOnTheScreen());
  expect(rpc).toHaveBeenCalledWith('possible_duplicates', { name: 'Estrela', brand: 'Damm' });
  await fireEvent.press(screen.getByRole('button', { name: 'Estrella Damm, Damm' }));
  expect(onPickExisting).toHaveBeenCalledWith('damm');
});

it('creates the beer with what was typed', async () => {
  await renderForm();
  await fireEvent.changeText(field('beers.new.name'), 'La Rossa');
  await fireEvent.changeText(field('beers.new.brand'), 'Birra Artesana');
  await fireEvent.changeText(field('beers.new.abv'), '6,5');
  await fireEvent.press(screen.getByRole('button', { name: t('beers.new.save') }));
  expect(rpc).toHaveBeenCalledWith('create_beer', { name: 'La Rossa', brand: 'Birra Artesana', abv: 6.5 });
  await waitFor(() => expect(onCreated).toHaveBeenCalledWith('new-beer'));
});

it('needs a name and a brand', async () => {
  await renderForm();
  expect(screen.getByRole('button', { name: t('beers.new.save') })).toBeDisabled();
});

it('explains a barcode that is already in the catalog', async () => {
  rpc.mockImplementation(async (fn: string) =>
    fn === 'create_beer' ? { data: null, error: { message: 'barcode_taken' } } : { data: [], error: null },
  );
  await renderForm({ initialBarcode: '8410793001115' });
  await fireEvent.changeText(field('beers.new.name'), 'X');
  await fireEvent.changeText(field('beers.new.brand'), 'Y');
  await fireEvent.press(screen.getByRole('button', { name: t('beers.new.save') }));
  expect(await screen.findByText(t('beers.new.errors.barcode_taken'))).toBeOnTheScreen();
  expect(onCreated).not.toHaveBeenCalled();
});
