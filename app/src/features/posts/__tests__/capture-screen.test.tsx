import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { forwardRef, useImperativeHandle } from 'react';

import { i18n } from '@/shared/i18n';
import { supabase } from '@/shared/lib/supabase';

import { CaptureScreen, publishPost, usePostDraft, VerificationBadge } from '..';

type CameraProps = { onBarcodeScanned?: (r: { type: string; data: string }) => void };
let mockCameraProps: CameraProps = {};
const mockTakePicture = jest.fn();
jest.mock('expo-camera', () => ({
  CameraView: jest.requireActual<typeof import('react')>('react').forwardRef(function MockCamera(
    props: CameraProps,
    ref,
  ) {
    mockCameraProps = props;
    jest
      .requireActual<typeof import('react')>('react')
      .useImperativeHandle(ref, () => ({ takePictureAsync: mockTakePicture }));
    return null;
  }),
  useCameraPermissions: () => [{ granted: true, canAskAgain: true }, jest.fn()],
}));
jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn() } }));
jest.mock('expo-location', () => ({
  requestForegroundPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  getCurrentPositionAsync: jest.fn(async () => ({ coords: { latitude: 41.38, longitude: 2.17 } })),
  Accuracy: { Balanced: 3 },
}));
jest.mock('@/shared/lib/supabase', () => ({ supabase: { rpc: jest.fn() } }));

void forwardRef;
void useImperativeHandle;
const t = (key: string, options?: object) => i18n.t(key as never, options as never) as unknown as string;
const rpc = supabase.rpc as jest.Mock;
const beer = { id: 'b1', name: 'Moritz', brand: 'Moritz', imageThumbUrl: null, abv: 5.4, styleCode: null };

beforeAll(() => i18n.changeLanguage('ca'));
beforeEach(() => {
  jest.clearAllMocks();
  mockCameraProps = {};
  usePostDraft.getState().reset();
  usePostDraft.getState().setBeer(beer);
  rpc.mockResolvedValue({ data: 'token-1', error: null });
  mockTakePicture.mockResolvedValue({ uri: 'file:///cap.jpg', width: 3000, height: 4000 });
});

it('asks how I drink it first, then shows the draught guide and takes the photo', async () => {
  await render(<CaptureScreen />);
  await fireEvent.press(screen.getByRole('radio', { name: t('posts.serving.tap') }));
  expect(rpc).toHaveBeenCalledWith('start_capture', { mode: 'tap' });
  expect(await screen.findByText(t('posts.capture.tapGuide'))).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: t('posts.capture.shoot') }));
  await waitFor(() => expect(router.back).toHaveBeenCalled());
  const draft = usePostDraft.getState();
  expect(draft.serving).toBe('tap');
  expect(draft.photo).toMatchObject({ uri: 'file:///cap.jpg', source: 'camera' });
  expect(draft.capture).toEqual({ token: 'token-1', barcode: null, lat: 41.38, lng: 2.17 });
});

it('scans the barcode before the photo of a bottle', async () => {
  usePostDraft.getState().setServing('bottle');
  await render(<CaptureScreen />);
  await waitFor(() => expect(rpc).toHaveBeenCalledWith('start_capture', { mode: 'barcode' }));
  expect(await screen.findByText(t('posts.capture.scanGuide'))).toBeOnTheScreen();
  await act(async () => mockCameraProps.onBarcodeScanned?.({ type: 'ean13', data: '8410793001115' }));
  expect(await screen.findByText(t('posts.capture.photoGuide'))).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: t('posts.capture.shoot') }));
  await waitFor(() => expect(usePostDraft.getState().capture?.barcode).toBe('8410793001115'));
});

it('lets me skip the barcode (the post will not be fully verified)', async () => {
  usePostDraft.getState().setServing('can');
  await render(<CaptureScreen />);
  await fireEvent.press(await screen.findByRole('button', { name: t('posts.capture.skipScan') }));
  expect(await screen.findByText(t('posts.capture.photoGuide'))).toBeOnTheScreen();
});

it('a gallery photo drops the capture', () => {
  usePostDraft
    .getState()
    .setCapturedPhoto(
      { uri: 'file:///a.jpg', width: 1, height: 1, source: 'camera', exifTakenAt: null },
      { token: 't', barcode: null, lat: null, lng: null },
    );
  usePostDraft
    .getState()
    .setPhoto({ uri: 'file:///b.jpg', width: 1, height: 1, source: 'library', exifTakenAt: null });
  expect(usePostDraft.getState().capture).toBeNull();
});

it('publishing sends the capture with the photo', async () => {
  rpc.mockResolvedValue({ data: 'post-1', error: null });
  const draft = {
    ...usePostDraft.getState(),
    serving: 'bottle' as const,
    photo: { uri: 'file:///a.jpg', width: 1, height: 1, source: 'camera' as const, exifTakenAt: null },
    capture: { token: 'tok', barcode: '8410793001115', lat: 41.38, lng: 2.17 },
  };
  const upload = jest.fn(async () => ({ path: 'u/a.jpg', thumbPath: 'u/a_t.jpg', width: 1, height: 1 }));
  await publishPost(draft, 'u1', { upload, remove: jest.fn() });
  expect(rpc).toHaveBeenCalledWith(
    'create_post',
    expect.objectContaining({
      capture_token: 'tok',
      scanned_barcode: '8410793001115',
      lat: 41.38,
      lng: 2.17,
    }),
  );
});

describe('VerificationBadge', () => {
  it('explains what was checked', async () => {
    await render(
      <VerificationBadge
        level="partial"
        details={{ in_app: true, fresh: true, near_venue: false, format_evidence: true, distance_m: 420 }}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: t('posts.verification.partial') }));
    expect(
      screen.getByText(t('posts.verification.checks.near_venue_no', { distance: 420 })),
    ).toBeOnTheScreen();
    expect(screen.getByText(t('posts.verification.checks.in_app_yes'))).toBeOnTheScreen();
  });
});
