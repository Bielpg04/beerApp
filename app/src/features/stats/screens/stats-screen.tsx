import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import type { Language } from '@/shared/i18n';
import { useTranslation } from '@/shared/i18n';
import { useTheme } from '@/shared/theme';
import { Button, Card, EmptyState, Screen, Text } from '@/shared/ui';

import { useCatalogProgress, useUserStats, type Dimension, type Progress } from '../api/stats';
import { Bar } from '../components/bar';
import { Heatmap } from '../components/heatmap';

export interface StatsScreenProps {
  userId: string;
  /** The personal map of visited bars, composed by the route (venues). */
  renderMap?: (venues: { id: string; name: string; count: number; lng: number; lat: number }[]) => ReactNode;
  /** For tests. */
  now?: Date;
}

/** Someone's stats (mine included): basics, share of the catalog, calendar, habits and tops. */
export function StatsScreen({ userId, renderMap, now }: StatsScreenProps) {
  const { t, i18n } = useTranslation();
  const { spacing } = useTheme();
  const stats = useUserStats(userId);
  const [today] = useState(() => now ?? new Date());

  if (stats.isError) {
    return (
      <EmptyState emoji="📡" title={t('common.connectionError')}>
        <Button title={t('common.retry')} onPress={() => void stats.refetch()} />
      </EmptyState>
    );
  }
  if (stats.isPending) return <EmptyState emoji="📊" title={t('common.loading')} />;
  if (!stats.data) return <EmptyState emoji="🔒" title={t('stats.private')} />;
  const s = stats.data;
  const number = (n: number) => new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 }).format(n);
  const weekdays = ['1', '2', '3', '4', '5', '6', '0'] as const;
  const topWeekday = weekdays.reduce<(typeof weekdays)[number]>(
    (best, d) => ((s.weekdays[d] ?? 0) > (s.weekdays[best] ?? 0) ? d : best),
    '1',
  );
  const topHour = Object.entries(s.hours).sort((a, b) => b[1] - a[1])[0]?.[0];

  return (
    <Screen scroll>
      <Section title={t('stats.basics.title')}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {[
            t('stats.basics.posts', { count: s.posts }),
            t('stats.basics.uniqueBeers', { count: s.unique_beers }),
            t('stats.basics.liters', { value: number(s.liters) }),
            t('stats.basics.countries', { count: s.countries }),
            t('stats.basics.styles', { count: s.styles }),
            t('stats.basics.breweries', { count: s.breweries }),
            t('stats.basics.venues', { count: s.venues }),
          ].map((label) => (
            <Card key={label} style={{ paddingVertical: spacing.sm }}>
              <Text variant="label">{label}</Text>
            </Card>
          ))}
        </View>
      </Section>

      <Section title={t('stats.catalog.title')}>
        <CatalogTotal userId={userId} />
        {(['country', 'brewery', 'style'] as const).map((d) => (
          <CatalogGroups key={d} userId={userId} dimension={d} />
        ))}
      </Section>

      <Section title={t('stats.calendar.title')}>
        <Heatmap days={s.days} now={today} />
        <Text>{t('stats.streaks.longest', { count: s.longest_streak })}</Text>
        <Text muted>{t('stats.streaks.current', { count: s.current_streak })}</Text>
      </Section>

      {s.posts > 0 ? (
        <Section title={t('stats.habits.title')}>
          <Text>{t('stats.habits.weekday', { day: t(`stats.weekdays.${topWeekday}`) })}</Text>
          {topHour !== undefined ? <Text>{t('stats.habits.hour', { hour: topHour })}</Text> : null}
        </Section>
      ) : null}

      {s.top_beers.length ? (
        <Section title={t('stats.tops.beers')}>
          {s.top_beers.map((b) => (
            <Row
              key={b.id}
              label={b.name}
              value={t('stats.times', { count: b.count })}
              onPress={() => router.push(`/beer/${b.id}`)}
            />
          ))}
        </Section>
      ) : null}
      {s.top_venues.length ? (
        <Section title={t('stats.tops.venues')}>
          {s.top_venues.map((v) => (
            <Row
              key={v.id}
              label={v.name}
              value={t('stats.times', { count: v.count })}
              onPress={() => router.push(`/venue/${v.id}`)}
            />
          ))}
        </Section>
      ) : null}
      {s.companion ? (
        <Card>
          <Text>
            {t('stats.companion', {
              name: s.companion.display_name ?? s.companion.username,
              count: s.companion.count,
            })}
          </Text>
        </Card>
      ) : null}
      {s.visited_venues.length && renderMap ? (
        <Section title={t('stats.map')}>{renderMap(s.visited_venues)}</Section>
      ) : null}
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const { spacing } = useTheme();
  return (
    <View style={{ gap: spacing.sm }}>
      <Text variant="subtitle" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

function Row({ label, value, onPress }: { label: string; value: string; onPress?: () => void }) {
  const { spacing } = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm }}
    >
      <Text>{label}</Text>
      <Text muted>{value}</Text>
    </Pressable>
  );
}

function CatalogTotal({ userId }: { userId: string }) {
  const { t, i18n } = useTranslation();
  const total = useCatalogProgress(userId, 'total').data?.[0];
  if (!total) return null;
  const format = (n: number) => new Intl.NumberFormat(i18n.language).format(n);
  return (
    <View style={{ gap: 4 }}>
      <Text>{t('stats.catalog.total', { drunk: format(total.drunk), total: format(total.total) })}</Text>
      <Bar value={total.total ? total.drunk / total.total : 0} />
    </View>
  );
}

function CatalogGroups({ userId, dimension }: { userId: string; dimension: Exclude<Dimension, 'total'> }) {
  const { t, i18n } = useTranslation();
  const { spacing } = useTheme();
  const groups = useCatalogProgress(userId, dimension);
  const [all, setAll] = useState(false);
  if (!groups.data?.length) return null;
  const shown = all ? groups.data : groups.data.slice(0, 5);
  const label = (g: Progress) =>
    dimension === 'style'
      ? (t(`beers.styles.${g.label}` as never, { defaultValue: g.label }) as unknown as string)
      : dimension === 'country'
        ? countryName(g.label, i18n.language as Language)
        : g.label;

  return (
    <View style={{ gap: spacing.xs }}>
      <Text variant="label">{t(`stats.catalog.${dimension}`)}</Text>
      {shown.map((g) => (
        <Pressable
          key={g.key}
          accessibilityRole="button"
          accessibilityLabel={`${label(g)}, ${g.drunk}/${g.total}`}
          onPress={() =>
            router.push(
              `/stats/group?user=${userId}&dimension=${dimension}&key=${encodeURIComponent(g.key)}&label=${encodeURIComponent(label(g))}`,
            )
          }
          style={{ gap: 2 }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text>{label(g)}</Text>
            <Text muted>
              {g.drunk}/{g.total}
            </Text>
          </View>
          <Bar value={g.total ? g.drunk / g.total : 0} />
        </Pressable>
      ))}
      {groups.data.length > 5 && !all ? (
        <Button title={t('stats.catalog.showAll')} variant="ghost" onPress={() => setAll(true)} />
      ) : null}
    </View>
  );
}

function countryName(code: string, language: Language): string {
  try {
    return new Intl.DisplayNames([language], { type: 'region' }).of(code) ?? code;
  } catch {
    return code;
  }
}
