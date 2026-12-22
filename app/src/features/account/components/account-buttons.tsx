import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';

import { useTranslation } from '@/shared/i18n';
import { useTheme } from '@/shared/theme';
import { Button, Sheet, Text } from '@/shared/ui';

import { deleteMyAccount, exportMyData } from '../api/account';

/** "Delete my account", with a confirmation that says it can't be undone. */
export function DeleteAccountButton({ onDeleted }: { onDeleted: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [confirming, setConfirming] = useState(false);
  const remove = useMutation({ mutationFn: deleteMyAccount, onSuccess: onDeleted });

  return (
    <>
      <Button title={t('account.delete.open')} variant="ghost" onPress={() => setConfirming(true)} />
      <Sheet visible={confirming} onClose={() => setConfirming(false)} title={t('account.delete.confirm')}>
        <Text>{t('account.delete.cannotUndo')}</Text>
        {remove.isError ? (
          <Text accessibilityRole="alert" style={{ color: colors.danger }}>
            {t('account.delete.error')}
          </Text>
        ) : null}
        <Button
          title={t('account.delete.confirmYes')}
          variant="danger"
          loading={remove.isPending}
          onPress={() => remove.mutate()}
        />
        <Button title={t('common.cancel')} variant="secondary" onPress={() => setConfirming(false)} />
      </Sheet>
    </>
  );
}

/** "Download my data": a JSON file through the share sheet. */
export function ExportDataButton() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const exporting = useMutation({ mutationFn: () => exportMyData(t('account.export.open')) });
  return (
    <>
      <Button
        title={t('account.export.open')}
        variant="secondary"
        loading={exporting.isPending}
        onPress={() => exporting.mutate()}
      />
      {exporting.isError ? (
        <Text accessibilityRole="alert" style={{ color: colors.danger }}>
          {t('account.export.error')}
        </Text>
      ) : null}
    </>
  );
}
