import * as Sentry from '@sentry/react-native';

import { initSentry } from '../sentry';

jest.mock('@sentry/react-native', () => ({ init: jest.fn() }));

beforeEach(() => jest.clearAllMocks());

it('does nothing without a DSN', () => {
  expect(initSentry(undefined)).toBe(false);
  expect(initSentry('')).toBe(false);
  expect(Sentry.init).not.toHaveBeenCalled();
});

it('starts Sentry without personal data when there is a DSN', () => {
  expect(initSentry('https://key@o1.ingest.sentry.io/1')).toBe(true);
  expect(Sentry.init).toHaveBeenCalledWith(
    expect.objectContaining({ dsn: 'https://key@o1.ingest.sentry.io/1', sendDefaultPii: false }),
  );
});
