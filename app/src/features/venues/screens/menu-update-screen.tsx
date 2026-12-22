import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { useBeerSearch, type BeerSummary } from '@/features/beers';
import { useTranslation } from '@/shared/i18n';
import { useDebounced } from '@/shared/lib/use-debounced';
import { useTheme } from '@/shared/theme';
import { Button, Card, Input, Screen, Text } from '@/shared/ui';

import { useReportPrice, useReportVenueBeer, useVenueMenu, type Serving } from '../api/menu';

const SERVINGS: Serving[] = ['tap', 'bottle', 'can'];
const CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF'];

export interface MenuUpdateScreenProps {
  venueId: string;
  /** The beer I just logged there, to report its price. */
  beerId?: string;
  beerName?: string;
  serving?: Serving;
}

/** Help fill a venue's menu: do they still have these? what else? how much was mine? */
export function MenuUpdateScreen({ venueId, beerId, beerName, serving }: MenuUpdateScreenProps) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const menu = useVenueMenu(venueId);
  const vote = useReportVenueBeer(venueId);

  return (
    <Screen scroll>
      <Text variant="title" accessibilityRole="header">
        {t('venues.menu.title')}
      </Text>
      {beerId && serving ? (
        <PriceCard venueId={venueId} beerId={beerId} beerName={beerName ?? ''} serving={serving} />
      ) : null}

      <Text variant="label">{t('venues.menu.stillThere')}</Text>
      {menu.data?.length === 0 ? <Text muted>{t('venues.menu.empty')}</Text> : null}
      {menu.data?.map((item) => (
        <View
          key={`${item.beerId}-${item.serving}`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}
        >
          <View style={{ flex: 1 }}>
            <Text>{item.beerName}</Text>
            <Text variant="caption" muted>
              {t(`posts.serving.${item.serving}`)}
            </Text>
          </View>
          <Button
            title={t('venues.menu.yesShort')}
            accessibilityLabel={t('venues.menu.yes', { name: item.beerName })}
            variant={item.myVote === true ? 'primary' : 'secondary'}
            onPress={() => vote.mutate({ beerId: item.beerId, serving: item.serving, available: true })}
          />
          <Button
            title={t('venues.menu.noShort')}
            accessibilityLabel={t('venues.menu.no', { name: item.beerName })}
            variant={item.myVote === false ? 'primary' : 'secondary'}
            onPress={() => vote.mutate({ beerId: item.beerId, serving: item.serving, available: false })}
          />
        </View>
      ))}
      {vote.isError ? <Text accessibilityRole="alert">{t('venues.menu.error')}</Text> : null}

      <AddBeer onAdd={(beer, s) => vote.mutate({ beerId: beer.id, serving: s, available: true })} />
    </Screen>
  );
}

function PriceCard({
  venueId,
  beerId,
  beerName,
  serving,
}: {
  venueId: string;
  beerId: string;
  beerName: string;
  serving: Serving;
}) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const report = useReportPrice(venueId);
  const [text, setText] = useState('');
  const [currency, setCurrency] = useState('EUR');
  const price = Number(text.replace(',', '.'));
  const valid = text.trim() !== '' && Number.isFinite(price) && price >= 0.3 && price <= 100;

  if (report.isSuccess) {
    return (
      <Card>
        <Text>{t('venues.menu.thanks')}</Text>
      </Card>
    );
  }
  return (
    <Card>
      <Input
        label={t('venues.menu.price', { name: beerName })}
        value={text}
        onChangeText={setText}
        keyboardType="decimal-pad"
      />
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        {CURRENCIES.map((c) => (
          <Chip key={c} label={c} selected={currency === c} onPress={() => setCurrency(c)} />
        ))}
      </View>
      {report.isError ? <Text accessibilityRole="alert">{t('venues.menu.error')}</Text> : null}
      <Button
        title={t('venues.menu.savePrice')}
        disabled={!valid}
        loading={report.isPending}
        onPress={() => report.mutate({ beerId, serving, price, currency })}
      />
    </Card>
  );
}

function AddBeer({ onAdd }: { onAdd: (beer: BeerSummary, serving: Serving) => void }) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<BeerSummary | null>(null);
  const [serving, setServing] = useState<Serving>('tap');
  const results = useBeerSearch(useDebounced(query, 300));

  return (
    <Card>
      <Text variant="label">{t('venues.menu.add')}</Text>
      {picked ? (
        <>
          <Text>{picked.name}</Text>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            {SERVINGS.map((s) => (
              <Chip
                key={s}
                role="radio"
                label={t(`posts.serving.${s}`)}
                selected={serving === s}
                onPress={() => setServing(s)}
              />
            ))}
          </View>
          <Button
            title={t('venues.menu.addYes')}
            onPress={() => {
              onAdd(picked, serving);
              setPicked(null);
              setQuery('');
            }}
          />
        </>
      ) : (
        <>
          <Input
            accessibilityLabel={t('venues.menu.addSearch')}
            placeholder={t('venues.menu.addSearch')}
            value={query}
            onChangeText={setQuery}
          />
          {query.trim().length >= 2
            ? results.data?.map((beer) => (
                <Pressable
                  key={beer.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${beer.name}, ${beer.brand}`}
                  onPress={() => setPicked(beer)}
                  style={{ paddingVertical: spacing.xs }}
                >
                  <Text>{beer.name}</Text>
                  <Text variant="caption" muted>
                    {beer.brand}
                  </Text>
                </Pressable>
              ))
            : null}
        </>
      )}
    </Card>
  );
}

function Chip({
  label,
  selected,
  onPress,
  role = 'button',
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  role?: 'button' | 'radio';
}) {
  const { colors, radius, spacing } = useTheme();
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={role === 'radio' ? { checked: selected } : { selected }}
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
}
