import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { useTheme } from '@/shared/theme';
import { Sheet, Text, VerificationBadge as Badge } from '@/shared/ui';

import type { VerificationDetails, VerificationLevel } from '../types';

const CHECKS = ['in_app', 'fresh', 'near_venue', 'format_evidence'] as const;

/** The level of a post and, when the details are known, a sheet explaining what was checked. */
export function VerificationBadge({
  level,
  details,
}: {
  level: VerificationLevel;
  details?: VerificationDetails;
}) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const [open, setOpen] = useState(false);
  const label = t(`verification.${level}`);
  if (!details) return <Badge level={level} />;

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => setOpen(true)}
        hitSlop={12}
        style={{ alignSelf: 'flex-start' }}
      >
        <Badge level={level} />
      </Pressable>
      <Sheet visible={open} onClose={() => setOpen(false)} title={label}>
        <Text muted>{t(`posts.verification.explain.${level}`)}</Text>
        <View style={{ gap: spacing.xs }}>
          {CHECKS.filter((check) => details[check] !== undefined).map((check) => (
            <Text key={check}>
              {t(`posts.verification.checks.${check}_${details[check] ? 'yes' : 'no'}`, {
                distance: details.distance_m ?? '?',
              })}
            </Text>
          ))}
        </View>
      </Sheet>
    </>
  );
}
