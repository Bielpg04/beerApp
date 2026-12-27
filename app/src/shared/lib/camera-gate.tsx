import { useCameraPermissions } from 'expo-camera';
import { useEffect, type ReactNode } from 'react';
import { Linking } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { Button, EmptyState } from '@/shared/ui';

export interface CameraGateProps {
  title: string;
  /** What the camera is for. */
  why: string;
  onClose: () => void;
  children: ReactNode;
}

/**
 * Shows its content once the camera is allowed. It asks by itself: App Review (5.1.1) rejects a
 * button of ours before the system question, so ours only come after a no.
 */
export function CameraGate({ title, why, onClose, children }: CameraGateProps) {
  const { t } = useTranslation();
  const [permission, request] = useCameraPermissions();
  const undecided = permission?.status === 'undetermined';

  useEffect(() => {
    if (undecided) void request();
  }, [undecided, request]);

  if (permission?.granted) return children;
  const denied = permission !== null && !undecided;
  const forGood = denied && !permission.canAskAgain;
  return (
    <EmptyState emoji="📷" title={title} message={forGood ? t('camera.denied') : why}>
      {forGood ? (
        <Button title={t('camera.openSettings')} onPress={() => void Linking.openSettings()} />
      ) : denied ? (
        <Button title={t('camera.continue')} onPress={() => void request()} />
      ) : null}
      <Button title={t('common.close')} variant="ghost" onPress={onClose} />
    </EmptyState>
  );
}
