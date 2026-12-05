import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { useTheme } from '@/shared/theme';
import { Sheet, Text } from '@/shared/ui';

import type { VerificationDetails, VerificationLevel } from '../types';

const EMOJI: Record<VerificationLevel, string> = { verified: '🟢', partial: '🟡', unverified: '⚪' };
const CHECKS = ['in_app', 'fresh', 'near_venue', 'format_evidence'] as const;

/** 🟢🟡⚪ with, when the details are known, a sheet explaining what was checked. */
export function VerificationBadge({
  level,
  details,
}: {
  level: VerificationLevel;
  details?: VerificationDetails;
}) {
  const { t } = useTranslation();
  const { colors, radius, spacing } = useTheme();
  const [open, setOpen] = useState(false);
  const label = t(`posts.verification.${level}`);

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={!details}
        onPress={() => setOpen(true)}
        style={{
          alignSelf: 'flex-start',
          flexDirection: 'row',
          gap: spacing.xs,
          paddingHorizontal: spacing.sm,
          paddingVertical: 2,
          borderRadius: radius.full,
          backgroundColor: colors.surfaceAlt,
        }}
      >
        <Text variant="caption">{EMOJI[level]}</Text>
        <Text variant="caption">{label}</Text>
      </Pressable>
      {details ? (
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
      ) : null}
    </>
  );
}
