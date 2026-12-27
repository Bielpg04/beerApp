import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, View } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { useTheme } from '@/shared/theme';
import { Button, Card, EmptyState, Sheet, Text, underHeader } from '@/shared/ui';

import { useAmIAdmin, useOpenReports, useResolveReport, type OpenReport } from '../api/moderation';

/** For admins: what people reported, most reported first; dismiss it or delete the post or comment. */
export function ReportsScreen() {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const reports = useOpenReports();
  const resolve = useResolveReport();
  const [deleting, setDeleting] = useState<OpenReport | null>(null);

  if (reports.isError) {
    return (
      <EmptyState emoji="📡" title={t('common.connectionError')}>
        <Button title={t('common.retry')} onPress={() => void reports.refetch()} />
      </EmptyState>
    );
  }
  if (reports.isPending) return <EmptyState emoji="🚩" title={t('common.loading')} />;

  return (
    <>
      <FlatList
        {...underHeader}
        style={{ backgroundColor: colors.background }}
        data={reports.data}
        keyExtractor={(r) => `${r.target_type}:${r.target_id}`}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}
        ListEmptyComponent={<EmptyState emoji="✅" title={t('moderation.admin.empty')} />}
        renderItem={({ item }) => (
          <ReportCard
            report={item}
            onDismiss={() =>
              resolve.mutate({ targetType: item.target_type, targetId: item.target_id, action: 'dismiss' })
            }
            onDelete={item.target_type === 'user' ? undefined : () => setDeleting(item)}
          />
        )}
      />
      <Sheet
        visible={deleting !== null}
        onClose={() => setDeleting(null)}
        title={t('moderation.admin.deleteConfirm')}
      >
        <Button
          title={t('moderation.admin.deleteConfirmYes')}
          variant="danger"
          onPress={() => {
            if (deleting)
              resolve.mutate({
                targetType: deleting.target_type,
                targetId: deleting.target_id,
                action: 'delete',
              });
            setDeleting(null);
          }}
        />
        <Button title={t('common.cancel')} variant="ghost" onPress={() => setDeleting(null)} />
      </Sheet>
    </>
  );
}

function ReportCard({
  report: r,
  onDismiss,
  onDelete,
}: {
  report: OpenReport;
  onDismiss: () => void;
  onDelete?: () => void;
}) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  return (
    <Card>
      <View style={{ gap: spacing.xs }}>
        <Text variant="caption" muted>
          {`${t(`moderation.admin.type.${r.target_type}`)} · ${t('moderation.admin.count', { count: r.reports })}`}
        </Text>
        <Text variant="label">@{r.author_username ?? '—'}</Text>
        {r.beer_name ? <Text muted>{r.beer_name}</Text> : null}
        {r.content ? <Text>{r.content}</Text> : null}
        <Text variant="caption">
          {r.reasons.map((reason) => t(`moderation.reasons.${reason}`)).join(' · ')}
        </Text>
        {r.details.map((d, i) => (
          <Text key={i} variant="caption" muted>
            {`“${d}”`}
          </Text>
        ))}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {r.post_id ? (
            <Button
              title={t('moderation.admin.openPost')}
              variant="ghost"
              onPress={() => router.push(`/post/${r.post_id}`)}
            />
          ) : (
            <Button
              title={t('moderation.admin.openProfile')}
              variant="ghost"
              onPress={() => router.push(`/user/${r.author_id}`)}
            />
          )}
          <Button title={t('moderation.admin.dismiss')} variant="secondary" onPress={onDismiss} />
          {onDelete ? (
            <Button title={t('moderation.admin.delete')} variant="danger" onPress={onDelete} />
          ) : null}
        </View>
      </View>
    </Card>
  );
}

/** Link to the reports, only for admins. */
export function ReportsAdminLink() {
  const { t } = useTranslation();
  const admin = useAmIAdmin();
  if (!admin.data) return null;
  return (
    <Button
      title={t('moderation.admin.title')}
      variant="ghost"
      onPress={() => router.push('/admin/reports')}
    />
  );
}
