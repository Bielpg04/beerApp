import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { useDebounced } from '@/shared/lib/use-debounced';
import { useTheme } from '@/shared/theme';
import { Button, Input, Sheet, Text } from '@/shared/ui';

import { useCreateVenue, useSearchVenues, useSyncVenues, useVenuesNear, type VenueRow } from '../api/venues';
import { boundsAround, usePosition } from '../lib/location';

export type PickedVenue = { id: string; name: string };

export interface VenuePickerProps {
  value: PickedVenue | null;
  onChange: (next: PickedVenue | null) => void;
}

/** "Where?": venues near me, by name, or a new one where I am. */
export function VenuePicker({ value, onChange }: VenuePickerProps) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const debounced = useDebounced(query, 300);
  const position = usePosition(open);
  const here = position.data ?? null;
  const sync = useSyncVenues();
  const near = useVenuesNear(here);
  const found = useSearchVenues(debounced, here);
  const create = useCreateVenue();
  const searching = query.trim().length >= 2;

  // Fill the venues around me from OpenStreetMap the first time I open the picker here.
  const { mutate: syncArea } = sync;
  useEffect(() => {
    if (here) syncArea(boundsAround(here));
  }, [here, syncArea]);

  const pick = (venue: PickedVenue) => {
    onChange(venue);
    setOpen(false);
    setQuery('');
  };
  const rows: VenueRow[] = (searching ? found.data : near.data) ?? [];

  return (
    <View style={{ gap: spacing.sm }}>
      <Text variant="label">{t('venues.picker.title')}</Text>
      {value ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <Text style={{ flex: 1 }}>{t('venues.picker.at', { name: value.name })}</Text>
          <Button title={t('venues.picker.remove')} variant="ghost" onPress={() => onChange(null)} />
        </View>
      ) : null}
      <Button title={t('venues.picker.open')} variant="secondary" onPress={() => setOpen(true)} />

      <Sheet visible={open} onClose={() => setOpen(false)} title={t('venues.picker.title')}>
        <Input
          accessibilityLabel={t('venues.picker.search')}
          placeholder={t('venues.picker.search')}
          value={query}
          onChangeText={setQuery}
        />
        {position.isFetched && !here ? <Text muted>{t('venues.picker.noLocation')}</Text> : null}
        {!searching && here && near.data?.length === 0 ? (
          <Text muted>{t('venues.picker.noneNear')}</Text>
        ) : null}
        {rows.map((venue) => (
          <Pressable
            key={venue.id}
            accessibilityRole="button"
            accessibilityLabel={venue.name}
            onPress={() => pick({ id: venue.id, name: venue.name })}
            style={{ paddingVertical: spacing.xs }}
          >
            <Text>{venue.name}</Text>
            <Text variant="caption" muted>
              {[venue.address, venue.distanceM !== null ? `${Math.round(venue.distanceM)} m` : null]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          </Pressable>
        ))}
        {searching && here ? (
          <Button
            title={t('venues.picker.createHere', { name: query.trim() })}
            variant="secondary"
            loading={create.isPending}
            onPress={() =>
              create.mutate(
                { name: query, position: here },
                { onSuccess: (id) => pick({ id, name: query.trim() }) },
              )
            }
          />
        ) : null}
        {create.isError ? <Text accessibilityRole="alert">{t('venues.picker.createError')}</Text> : null}
      </Sheet>
    </View>
  );
}
