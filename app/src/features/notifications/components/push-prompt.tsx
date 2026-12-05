import { useEffect, useState } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Button, Card, Text } from '@/shared/ui';

import { enablePush, pushPermission, type PushStatus } from '../lib/push';

/** Turns push on for this device, or says why it can't. */
export function PushPrompt({ showEnabled = false }: { showEnabled?: boolean }) {
  const { t, i18n } = useTranslation();
  const [status, setStatus] = useState<PushStatus | 'unknown' | 'ask'>('unknown');

  useEffect(() => {
    let alive = true;
    void pushPermission().then((s) => {
      if (alive) setStatus(s === 'granted' ? 'granted' : 'ask');
    });
    return () => {
      alive = false;
    };
  }, []);

  if (status === 'unknown' || (status === 'granted' && !showEnabled)) return null;
  return (
    <Card>
      <Text variant="label">{t('notifications.push.title')}</Text>
      {status === 'ask' ? (
        <Button
          title={t('notifications.push.enable')}
          onPress={() => void enablePush(i18n.language).then(setStatus)}
        />
      ) : (
        <Text muted>
          {t(status === 'granted' ? 'notifications.push.enabled' : `notifications.push.${status}`)}
        </Text>
      )}
    </Card>
  );
}
