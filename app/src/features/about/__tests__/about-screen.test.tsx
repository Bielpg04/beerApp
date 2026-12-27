import { fireEvent, render, screen } from '@testing-library/react-native';
import { openBrowserAsync } from 'expo-web-browser';

import { i18n } from '@/shared/i18n';
import { FEEDBACK_URL, LEGAL_URLS, RESPONSIBLE_URL } from '@/shared/lib/links';

import { AboutScreen, OnboardingNotice } from '..';

jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn() }));
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: '1.2.3' } } }));

const t = (key: string, options?: object) => i18n.t(key as never, options as never) as unknown as string;

beforeEach(() => jest.clearAllMocks());

it('shows the app version', async () => {
  await render(<AboutScreen />);
  expect(screen.getByText(t('about.version', { version: '1.2.3' }))).toBeTruthy();
});

it('credits every open data source with its licence', async () => {
  await render(<AboutScreen />);
  expect(screen.getByText(t('about.offLicence'))).toBeTruthy();
  expect(screen.getByText(t('about.obdbLicence'))).toBeTruthy();
  expect(screen.getByText(t('about.osmLicence'))).toBeTruthy();
});

it('opens the sources in the browser', async () => {
  await render(<AboutScreen />);
  await fireEvent.press(screen.getByRole('link', { name: 'Open Food Facts' }));
  expect(openBrowserAsync).toHaveBeenCalledWith('https://world.openfoodfacts.org');
  await fireEvent.press(screen.getByRole('link', { name: 'Open Brewery DB' }));
  expect(openBrowserAsync).toHaveBeenCalledWith('https://www.openbrewerydb.org');
});

it('links the privacy policy and the terms', async () => {
  await render(<AboutScreen />);
  await fireEvent.press(screen.getByRole('link', { name: t('legal.privacy') }));
  expect(openBrowserAsync).toHaveBeenCalledWith(LEGAL_URLS.privacy);
  await fireEvent.press(screen.getByRole('link', { name: t('legal.terms') }));
  expect(openBrowserAsync).toHaveBeenCalledWith(LEGAL_URLS.terms);
});

it('reminds to drink responsibly, with a link to official information', async () => {
  await render(<AboutScreen />);
  expect(screen.getByText(t('responsible.message'))).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('link', { name: t('responsible.more') }));
  expect(openBrowserAsync).toHaveBeenCalledWith(RESPONSIBLE_URL);
});

it('lets beta testers send feedback', async () => {
  await render(<AboutScreen />);
  await fireEvent.press(screen.getByRole('link', { name: t('about.feedback') }));
  expect(openBrowserAsync).toHaveBeenCalledWith(FEEDBACK_URL);
});

it('the onboarding notice has the same reminder and the legal links', async () => {
  await render(<OnboardingNotice />);
  expect(screen.getByText(t('responsible.message'))).toBeOnTheScreen();
  expect(screen.getByRole('link', { name: t('legal.privacy') })).toBeOnTheScreen();
  expect(screen.getByRole('link', { name: t('legal.terms') })).toBeOnTheScreen();
});
