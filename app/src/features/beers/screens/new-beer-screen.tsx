import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { useDebounced } from '@/shared/lib/use-debounced';
import { useTheme } from '@/shared/theme';
import { Button, Card, Input, Screen, Text } from '@/shared/ui';

import { useCreateBeer, usePossibleDuplicates } from '../api/create-beer';

const KNOWN_ERRORS = ['barcode_taken', 'invalid_barcode', 'invalid_abv', 'too_many_pending'] as const;

export interface NewBeerScreenProps {
  initialName?: string;
  initialBarcode?: string;
  /** The beer was created (pending): the route opens it or puts it in the post. */
  onCreated: (beerId: string) => void;
  /** The beer already existed: the route opens it or puts it in the post. */
  onPickExisting: (beerId: string) => void;
}

function parseAbv(text: string): number | null | 'invalid' {
  const clean = text.trim().replace(',', '.').replace('%', '');
  if (!clean) return null;
  const n = Number(clean);
  return Number.isFinite(n) && n >= 0 && n <= 70 ? n : 'invalid';
}

/** Add a beer that is not in the catalog, warning about the ones that look the same. */
export function NewBeerScreen({
  initialName = '',
  initialBarcode = '',
  onCreated,
  onPickExisting,
}: NewBeerScreenProps) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const [name, setName] = useState(initialName);
  const [brand, setBrand] = useState('');
  const [abvText, setAbvText] = useState('');
  const [barcode, setBarcode] = useState(initialBarcode);
  const debouncedName = useDebounced(name, 300);
  const debouncedBrand = useDebounced(brand, 300);
  const duplicates = usePossibleDuplicates(debouncedName, debouncedBrand);
  const create = useCreateBeer();
  const abv = parseAbv(abvText);
  const canSave = name.trim().length > 0 && brand.trim().length > 0 && abv !== 'invalid';
  const errorKey = create.error?.message;

  return (
    <Screen scroll>
      <Text variant="title" accessibilityRole="header">
        {t('beers.new.title')}
      </Text>
      <Text muted>{t('beers.new.hint')}</Text>
      <Input label={t('beers.new.name')} value={name} onChangeText={setName} maxLength={100} />
      <Input label={t('beers.new.brand')} value={brand} onChangeText={setBrand} maxLength={100} />

      {duplicates.data?.length ? (
        <Card>
          <Text variant="label">{t('beers.new.duplicates')}</Text>
          {duplicates.data.map((beer) => (
            <Pressable
              key={beer.id}
              accessibilityRole="button"
              accessibilityLabel={`${beer.name}, ${beer.brand}`}
              onPress={() => onPickExisting(beer.id)}
              style={{ paddingVertical: spacing.xs }}
            >
              <Text>{beer.name}</Text>
              <Text variant="caption" muted>
                {beer.brand}
              </Text>
            </Pressable>
          ))}
        </Card>
      ) : null}

      <Input
        label={t('beers.new.abv')}
        value={abvText}
        onChangeText={setAbvText}
        keyboardType="decimal-pad"
        error={abv === 'invalid' ? t('beers.new.errors.invalid_abv') : undefined}
      />
      <Input
        label={t('beers.new.barcode')}
        value={barcode}
        onChangeText={setBarcode}
        keyboardType="number-pad"
      />

      {errorKey ? (
        <Text accessibilityRole="alert">
          {t(
            (KNOWN_ERRORS as readonly string[]).includes(errorKey)
              ? `beers.new.errors.${errorKey as (typeof KNOWN_ERRORS)[number]}`
              : 'beers.new.errors.generic',
          )}
        </Text>
      ) : null}
      <View>
        <Button
          title={t('beers.new.save')}
          disabled={!canSave}
          loading={create.isPending}
          onPress={() =>
            create.mutate(
              { name, brand, abv: abv === 'invalid' ? null : abv, barcode: barcode.trim() || null },
              { onSuccess: (beerId) => onCreated(beerId) },
            )
          }
        />
      </View>
    </Screen>
  );
}
