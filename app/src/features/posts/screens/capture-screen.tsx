import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { supabase } from '@/shared/lib/supabase';
import { useTheme } from '@/shared/theme';
import { Button, Card, Screen, Text } from '@/shared/ui';

import { usePostDraft } from '../lib/draft';
import type { Serving } from '../types';

const SERVINGS: Serving[] = ['tap', 'bottle', 'can'];

type Phase = 'serving' | 'scan' | 'photo';

async function positionIfAllowed(): Promise<{ lat: number; lng: number } | null> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return null;
    const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return { lat: coords.latitude, lng: coords.longitude };
  } catch {
    return null;
  }
}

/**
 * The app's own camera (US-901/902): asks how I drink it, gets a one-time capture token from the
 * server, guides the shot (draught: frame the tap; bottle/can: scan the barcode, then the photo)
 * and stores the photo with its capture proof in the draft.
 */
export function CaptureScreen() {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const serving = usePostDraft((s) => s.serving);
  const [phase, setPhase] = useState<Phase>(serving ? (serving === 'tap' ? 'photo' : 'scan') : 'serving');
  const [token, setToken] = useState<string | null>(null);
  const [barcode, setBarcode] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  const start = (s: Serving) =>
    supabase
      .rpc('start_capture', { mode: s === 'tap' ? 'tap' : 'barcode' })
      .then(({ data, error: rpcError }) => {
        if (rpcError || !data) setError(true);
        else setToken(data);
      });

  // A serving chosen before (details step) starts the capture straight away.
  const initialServing = useRef(serving);
  useEffect(() => {
    if (initialServing.current) void start(initialServing.current);
  }, []);

  const choose = (s: Serving) => {
    usePostDraft.getState().setServing(s);
    setPhase(s === 'tap' ? 'photo' : 'scan');
    void start(s);
  };

  const shoot = async () => {
    if (!camera.current) return;
    setBusy(true);
    try {
      const picture = await camera.current.takePictureAsync({ quality: 1 });
      if (!picture) return;
      const where = await positionIfAllowed();
      usePostDraft.getState().setCapturedPhoto(
        {
          uri: picture.uri,
          width: picture.width,
          height: picture.height,
          source: 'camera',
          exifTakenAt: null,
        },
        { token: token ?? '', barcode, lat: where?.lat ?? null, lng: where?.lng ?? null },
      );
      router.back();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  if (phase === 'serving') {
    return (
      <Screen>
        <Text variant="title" accessibilityRole="header">
          {t('posts.capture.howTitle')}
        </Text>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          {SERVINGS.map((s) => (
            <Pressable
              key={s}
              accessibilityRole="radio"
              accessibilityLabel={t(`posts.serving.${s}`)}
              accessibilityState={{ checked: false }}
              onPress={() => choose(s)}
              style={{
                flex: 1,
                padding: spacing.lg,
                borderRadius: 12,
                backgroundColor: colors.surfaceAlt,
                alignItems: 'center',
              }}
            >
              <Text variant="label">{t(`posts.serving.${s}`)}</Text>
            </Pressable>
          ))}
        </View>
        <Button title={t('common.cancel')} variant="ghost" onPress={() => router.back()} />
      </Screen>
    );
  }

  if (permission && !permission.granted) {
    return (
      <Screen>
        <Text>{t('posts.new.photoPermission')}</Text>
        <Button title={t('posts.capture.allowCamera')} onPress={() => void requestPermission()} />
        <Button title={t('common.cancel')} variant="ghost" onPress={() => router.back()} />
      </Screen>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <CameraView
        ref={camera}
        style={{ flex: 1 }}
        barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
        onBarcodeScanned={
          phase === 'scan'
            ? ({ data }) => {
                setBarcode(data);
                setPhase('photo');
              }
            : undefined
        }
      />
      {/* the guide */}
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          padding: spacing.xl,
          justifyContent: 'space-between',
        }}
      >
        <Card>
          <Text style={{ textAlign: 'center' }}>
            {phase === 'scan'
              ? t('posts.capture.scanGuide')
              : serving === 'tap'
                ? t('posts.capture.tapGuide')
                : t('posts.capture.photoGuide')}
          </Text>
        </Card>
        <View
          pointerEvents="none"
          style={{
            alignSelf: 'center',
            width: phase === 'scan' ? 260 : 240,
            height: phase === 'scan' ? 140 : 320,
            borderWidth: 3,
            borderColor: colors.primary,
            borderRadius: 16,
          }}
        />
        <View style={{ gap: spacing.sm }}>
          {error ? (
            <Card>
              <Text accessibilityRole="alert">{t('posts.capture.error')}</Text>
            </Card>
          ) : null}
          {phase === 'scan' ? (
            <Button
              title={t('posts.capture.skipScan')}
              variant="secondary"
              onPress={() => setPhase('photo')}
            />
          ) : (
            <Button title={t('posts.capture.shoot')} loading={busy} onPress={() => void shoot()} />
          )}
          <Button title={t('common.cancel')} variant="ghost" onPress={() => router.back()} />
        </View>
      </View>
    </View>
  );
}
