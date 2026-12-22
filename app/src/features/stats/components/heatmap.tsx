import { View } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { useTheme } from '@/shared/theme';

const WEEKS = 26;
const DAY_MS = 86_400_000;

function iso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** The last 26 weeks, one square per day, darker with more posts. */
export function Heatmap({ days, now }: { days: Record<string, number>; now: Date }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const max = Math.max(1, ...Object.values(days));
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  // start on the Monday of the first week shown
  const startOffset = (today.getUTCDay() + 6) % 7;
  const start = new Date(today.getTime() - ((WEEKS - 1) * 7 + startOffset) * DAY_MS);

  return (
    <View style={{ flexDirection: 'row', gap: 2 }}>
      {Array.from({ length: WEEKS }, (_, w) => (
        <View key={w} style={{ gap: 2 }}>
          {Array.from({ length: 7 }, (_, d) => {
            const date = new Date(start.getTime() + (w * 7 + d) * DAY_MS);
            if (date > today) return <View key={d} style={{ width: 10, height: 10 }} />;
            const key = iso(date);
            const count = days[key] ?? 0;
            return (
              <View
                key={d}
                accessible={count > 0}
                accessibilityLabel={count > 0 ? t('stats.calendar.day', { date: key, count }) : undefined}
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 2,
                  backgroundColor: count > 0 ? colors.primary : colors.surfaceAlt,
                  opacity: count > 0 ? 0.35 + 0.65 * (count / max) : 1,
                }}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}
