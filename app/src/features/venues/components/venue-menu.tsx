import { View } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { useTheme } from '@/shared/theme';
import { Text } from '@/shared/ui';

import { formatPrice, type MenuItem } from '../api/menu';

/** What a venue has, as people confirmed it, with the median price. */
export function VenueMenu({ items }: { venueId: string; items: MenuItem[] }) {
  const { t, i18n } = useTranslation();
  const { spacing } = useTheme();
  if (items.length === 0) return <Text muted>{t('venues.menu.empty')}</Text>;
  return (
    <View style={{ gap: spacing.sm }}>
      {items.map((item) => (
        <View key={`${item.beerId}-${item.serving}`} style={{ flexDirection: 'row', gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <Text>{item.beerName}</Text>
            <Text variant="caption" muted>
              {t(`posts.serving.${item.serving}`)} · {t('venues.menu.confirmed', { count: item.yesVotes })}
            </Text>
          </View>
          {item.medianPrice !== null && item.currency ? (
            <Text variant="label">
              {formatPrice(item.medianPrice, item.currency, i18n.language)}
              {item.volumeMl ? ` · ${item.volumeMl} ml` : ''}
            </Text>
          ) : null}
        </View>
      ))}
    </View>
  );
}
