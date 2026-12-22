import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { useTheme } from '@/shared/theme';
import { Button, EmptyState, Screen, Sheet, Text } from '@/shared/ui';

import { useMyHistory, type HistoryFilters, type HistoryItem, type Named } from '../api/history';
import { formatConsumedAt, formatServing } from '../lib/format';

type Period = 'all' | 'month' | 'year';
type Picker = 'beer' | 'venue' | 'friend' | null;

function sinceFor(period: Period, now: Date): string | undefined {
  if (period === 'month') return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  if (period === 'year') return new Date(Date.UTC(now.getUTCFullYear(), 0, 1)).toISOString();
  return undefined;
}

function distinct(items: Named[]): Named[] {
  const seen = new Map<string, Named>();
  for (const item of items) if (!seen.has(item.id)) seen.set(item.id, item);
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** My history: every post I logged (also off the feed), by month, with filters. */
export function HistoryScreen({ now }: { now?: Date } = {}) {
  const { t, i18n } = useTranslation();
  const { colors, radius, spacing } = useTheme();
  const [period, setPeriod] = useState<Period>('all');
  const [filters, setFilters] = useState<Omit<HistoryFilters, 'since'>>({});
  const [picker, setPicker] = useState<Picker>(null);
  const [today] = useState(() => now ?? new Date());
  const history = useMyHistory({ ...filters, since: sinceFor(period, today) });
  const items = useMemo(() => history.data?.pages.flat() ?? [], [history.data]);

  const groups = useMemo(() => {
    const format = new Intl.DateTimeFormat(i18n.language, { month: 'long', year: 'numeric' });
    const out: { title: string; items: HistoryItem[] }[] = [];
    for (const item of items) {
      const title = format.format(new Date(item.consumedAt));
      const last = out.at(-1);
      if (last?.title === title) last.items.push(item);
      else out.push({ title, items: [item] });
    }
    return out;
  }, [items, i18n.language]);

  const options: Record<Exclude<Picker, null>, Named[]> = {
    beer: distinct(items.map((i) => ({ id: i.beer.id, name: i.beer.name }))),
    venue: distinct(items.flatMap((i) => (i.venue ? [i.venue] : []))),
    friend: distinct(items.flatMap((i) => i.tagged)),
  };

  const chip = (label: string, selected: boolean, onPress: () => void, a11y?: string) => (
    <Pressable
      key={a11y ?? label}
      accessibilityRole="button"
      accessibilityLabel={a11y ?? label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xs,
        borderRadius: radius.full,
        backgroundColor: selected ? colors.primary : colors.surfaceAlt,
      }}
    >
      <Text variant="label">{label}</Text>
    </Pressable>
  );

  return (
    <Screen scroll>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {chip(t('posts.history.all'), period === 'all', () => setPeriod('all'))}
        {chip(t('posts.history.thisMonth'), period === 'month', () => setPeriod('month'))}
        {chip(t('posts.history.thisYear'), period === 'year', () => setPeriod('year'))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {(['beer', 'venue', 'friend'] as const).map((key) =>
          filters[key]
            ? chip(
                `✕ ${filters[key]!.name}`,
                true,
                () => setFilters((f) => ({ ...f, [key]: undefined })),
                t('posts.history.clear', { name: filters[key]!.name }),
              )
            : chip(t(`posts.history.${key}`), false, () => setPicker(key)),
        )}
      </View>

      {history.isError ? (
        <Button title={t('common.retry')} variant="secondary" onPress={() => void history.refetch()} />
      ) : null}
      {history.isSuccess && items.length === 0 ? (
        <EmptyState emoji="📖" title={t('posts.history.empty')} />
      ) : null}

      {groups.map((group) => (
        <View key={group.title} style={{ gap: spacing.sm }}>
          <Text variant="subtitle" accessibilityRole="header">
            {group.title}
          </Text>
          {group.items.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="link"
              accessibilityLabel={item.beer.name}
              onPress={() => router.push(`/post/${item.id}`)}
              style={{ gap: 2 }}
            >
              <Text variant="label">{item.beer.name}</Text>
              <Text variant="caption" muted>
                {[
                  formatConsumedAt(item.consumedAt, i18n.language),
                  formatServing(item.serving, null, t),
                  item.venue?.name,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
              {!item.publishToFeed ? (
                <Text variant="caption" muted>
                  {t('posts.notOnFeed')}
                </Text>
              ) : null}
            </Pressable>
          ))}
        </View>
      ))}

      {history.hasNextPage ? (
        <Button
          title={t('posts.grid.more')}
          variant="secondary"
          loading={history.isFetchingNextPage}
          onPress={() => void history.fetchNextPage()}
        />
      ) : null}

      <Sheet
        visible={picker !== null}
        onClose={() => setPicker(null)}
        title={picker ? t(`posts.history.${picker}`) : ''}
      >
        {picker && options[picker].length === 0 ? <Text muted>{t('posts.history.noOptions')}</Text> : null}
        {picker
          ? options[picker].map((option) => (
              <Pressable
                key={option.id}
                accessibilityRole="button"
                accessibilityLabel={option.name}
                onPress={() => {
                  setFilters((f) => ({ ...f, [picker]: option }));
                  setPicker(null);
                }}
                style={{ paddingVertical: spacing.xs }}
              >
                <Text>{option.name}</Text>
              </Pressable>
            ))
          : null}
      </Sheet>
    </Screen>
  );
}
