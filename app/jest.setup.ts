import { timeoutManager } from '@tanstack/react-query';
import mockAsyncStorage from '@react-native-async-storage/async-storage/jest/async-storage-mock';
import mockSafeAreaContext from 'react-native-safe-area-context/jest/mock';

jest.mock('react-native-safe-area-context', () => mockSafeAreaContext);
jest.mock('@react-native-async-storage/async-storage', () => mockAsyncStorage);

// The Supabase client is created on import; tests never reach the network.
process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:54321';
process.env.EXPO_PUBLIC_SUPABASE_KEY = 'sb_publishable_test';

// MapLibre is a native ESM module Jest can't load; tests that need the map mock it with props they inspect.
jest.mock('@maplibre/maplibre-react-native', () => ({
  Map: () => null,
  Camera: () => null,
  GeoJSONSource: () => null,
  Layer: () => null,
  UserLocation: () => null,
}));

// expo-notifications needs native modules; screens that use push mock what they inspect.
jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(async () => ({ status: 'undetermined' })),
  requestPermissionsAsync: jest.fn(async () => ({ status: 'denied' })),
  getExpoPushTokenAsync: jest.fn(),
  setNotificationHandler: jest.fn(),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
}));

// expo-sharing is native; tests that share mock what they inspect.
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(async () => undefined) }));

// Sentry is native; the root layout starts it only with a DSN.
jest.mock('@sentry/react-native', () => ({ init: jest.fn(), wrap: (c: unknown) => c }));

// The preset's Modal never says it has closed; the iOS one does (Sheet's onClosed waits for it).
jest.mock('react-native/Libraries/Modal/Modal', () => {
  const React = jest.requireActual('react');
  const { default: Preset } = jest.requireActual('@react-native/jest-preset/jest/mocks/Modal');
  function Modal(props: { visible?: boolean; onDismiss?: () => void }) {
    const { visible = true, onDismiss } = props;
    const was = React.useRef(visible);
    React.useEffect(() => {
      if (was.current && !visible) onDismiss?.();
      was.current = visible;
    }, [visible, onDismiss]);
    return React.createElement(Preset, props);
  }
  return { __esModule: true, default: Modal };
});

// TanStack Query keeps a 5-minute timer for every finished query and mutation; Jest would wait for it.
const unref = <T>(timer: T): T => {
  (timer as { unref?: () => void }).unref?.();
  return timer;
};
timeoutManager.setTimeoutProvider({
  setTimeout: (callback, delay) => unref(setTimeout(callback, delay)),
  clearTimeout: (timer) => clearTimeout(timer),
  setInterval: (callback, delay) => unref(setInterval(callback, delay)),
  clearInterval: (timer) => clearInterval(timer),
});
