import { useState } from 'react';
import { View } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { useTheme } from '@/shared/theme';
import { Button, ChoiceChips, Input, Sheet, Text } from '@/shared/ui';

import { REASONS, useReportContent, type Reason, type TargetType } from '../api/moderation';

/** "Report" and the sheet to pick a reason; afterwards, thanks and a reminder that blocking exists. */
export function ReportButton({
  targetType,
  targetId,
  compact = false,
}: {
  targetType: TargetType;
  targetId: string;
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const { spacing, colors } = useTheme();
  const report = useReportContent();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<Reason | null>(null);
  const [details, setDetails] = useState('');

  const close = () => {
    setOpen(false);
    setReason(null);
    setDetails('');
    report.reset();
  };

  return (
    <>
      {compact ? (
        <Text
          variant="caption"
          muted
          accessibilityRole="button"
          accessibilityLabel={t('moderation.report.open')}
          onPress={() => setOpen(true)}
        >
          {t('moderation.report.open')}
        </Text>
      ) : (
        <Button title={t('moderation.report.open')} variant="ghost" onPress={() => setOpen(true)} />
      )}
      <Sheet visible={open} onClose={close} title={t(`moderation.report.title.${targetType}`)}>
        {report.isSuccess ? (
          <View style={{ gap: spacing.md }}>
            <Text variant="label">{t('moderation.report.thanks')}</Text>
            <Text muted>{t('moderation.report.blockHint')}</Text>
            <Button title={t('moderation.report.close')} onPress={close} />
          </View>
        ) : (
          <View style={{ gap: spacing.md }}>
            <ChoiceChips
              choices={REASONS.map((r) => ({ value: r, label: t(`moderation.reasons.${r}`) }))}
              value={reason}
              onChange={setReason}
            />
            <Input
              label={t('moderation.report.details')}
              value={details}
              onChangeText={setDetails}
              maxLength={500}
              multiline
            />
            {report.isError ? <Text style={{ color: colors.danger }}>{t('auth.errors.generic')}</Text> : null}
            <Button
              title={t('moderation.report.send')}
              disabled={!reason}
              loading={report.isPending}
              onPress={() => reason && report.mutate({ targetType, targetId, reason, details })}
            />
          </View>
        )}
      </Sheet>
    </>
  );
}
