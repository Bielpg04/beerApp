import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { useDebounced } from '@/shared/lib/use-debounced';
import { useTheme } from '@/shared/theme';
import { Button, Card, EmptyState, Input, Screen, Sheet, Text } from '@/shared/ui';

import { useAmIAdmin, usePendingBeers, useReviewBeer, type PendingBeer } from '../api/review';
import { useBeerSearch } from '../api/search';

/** Admins only: beers added by users, to approve, reject or merge into an existing one. */
export function PendingBeersScreen() {
  const { t } = useTranslation();
  const pending = usePendingBeers();
  const review = useReviewBeer();
  const [merging, setMerging] = useState<PendingBeer | null>(null);

  if (pending.isError) return <EmptyState emoji="🔒" title={t('beers.review.forbidden')} />;
  if (pending.isPending) return <Screen />;
  if (pending.data.length === 0) return <EmptyState emoji="✅" title={t('beers.review.empty')} />;

  return (
    <Screen scroll>
      {review.isError ? <Text accessibilityRole="alert">{t('beers.review.error')}</Text> : null}
      {pending.data.map((beer) => (
        <Card key={beer.id}>
          <Text variant="label">{beer.name}</Text>
          <Text muted>
            {beer.brand}
            {beer.abv !== null ? ` · ${beer.abv}%` : ''}
            {beer.barcodes.length ? ` · ${beer.barcodes.join(', ')}` : ''}
          </Text>
          <Text variant="caption" muted>
            {t('beers.review.by', { username: beer.createdBy ?? '?' })} ·{' '}
            {t('beers.review.posts', { count: beer.postCount })}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Button
              title={t('beers.review.approve')}
              onPress={() => review.mutate({ beer: beer.id, action: 'approve' })}
            />
            <Button title={t('beers.review.merge')} variant="secondary" onPress={() => setMerging(beer)} />
            <Button
              title={t('beers.review.reject')}
              variant="ghost"
              disabled={beer.postCount > 0}
              onPress={() => review.mutate({ beer: beer.id, action: 'reject' })}
            />
          </View>
        </Card>
      ))}
      <MergeSheet
        beer={merging}
        onClose={() => setMerging(null)}
        onPick={(targetId) => {
          if (merging) review.mutate({ beer: merging.id, action: 'merge', mergeInto: targetId });
          setMerging(null);
        }}
      />
    </Screen>
  );
}

function MergeSheet({
  beer,
  onClose,
  onPick,
}: {
  beer: PendingBeer | null;
  onClose: () => void;
  onPick: (beerId: string) => void;
}) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const [query, setQuery] = useState('');
  const results = useBeerSearch(useDebounced(query, 300));
  return (
    <Sheet
      visible={beer !== null}
      onClose={onClose}
      title={t('beers.review.mergeTitle', { name: beer?.name ?? '' })}
    >
      <Input
        accessibilityLabel={t('beers.review.mergeSearch')}
        placeholder={t('beers.review.mergeSearch')}
        value={query}
        onChangeText={setQuery}
      />
      {(results.data ?? [])
        .filter((b) => b.id !== beer?.id)
        .map((b) => (
          <Pressable
            key={b.id}
            accessibilityRole="button"
            accessibilityLabel={`${b.name}, ${b.brand}`}
            onPress={() => onPick(b.id)}
            style={{ paddingVertical: spacing.xs }}
          >
            <Text>{b.name}</Text>
            <Text variant="caption" muted>
              {b.brand}
            </Text>
          </Pressable>
        ))}
    </Sheet>
  );
}

/** "Beers to review" on my profile, only for admins. */
export function AdminLink() {
  const { t } = useTranslation();
  const admin = useAmIAdmin();
  if (!admin.data) return null;
  return (
    <Button title={t('beers.review.title')} variant="ghost" onPress={() => router.push('/admin/beers')} />
  );
}
