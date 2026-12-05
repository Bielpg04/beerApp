import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { useTheme } from '@/shared/theme';
import { Button, Input, Sheet, Text } from '@/shared/ui';

import { useFriends } from '../api/friends';
import type { Person } from '../types';

export interface FriendPickerProps {
  value: Person[];
  onChange: (next: Person[]) => void;
}

/** "With whom?": pick friends to tag, filtering my list by name. */
export function FriendPicker({ value, onChange }: FriendPickerProps) {
  const { t } = useTranslation();
  const { colors, radius, spacing } = useTheme();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState('');
  const friends = useFriends();
  const selected = new Set(value.map((p) => p.id));
  const names = value.map((p) => p.displayName ?? p.username).join(', ');

  const shown = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return (friends.data ?? []).filter(
      (p) => !q || p.username.toLowerCase().includes(q) || (p.displayName ?? '').toLowerCase().includes(q),
    );
  }, [friends.data, filter]);

  const toggle = (person: Person) =>
    onChange(selected.has(person.id) ? value.filter((p) => p.id !== person.id) : [...value, person]);

  return (
    <View style={{ gap: spacing.sm }}>
      <Text variant="label">{t('social.tags.title')}</Text>
      {value.length > 0 ? <Text>{t('social.tags.with', { names })}</Text> : null}
      <Button title={t('social.tags.add')} variant="secondary" onPress={() => setOpen(true)} />
      <Sheet visible={open} onClose={() => setOpen(false)} title={t('social.tags.title')}>
        <Input
          accessibilityLabel={t('social.tags.filter')}
          placeholder={t('social.tags.filter')}
          value={filter}
          onChangeText={setFilter}
          autoCapitalize="none"
        />
        {friends.data?.length === 0 ? <Text muted>{t('social.tags.noFriends')}</Text> : null}
        {shown.map((person) => {
          const name = person.displayName ?? person.username;
          const checked = selected.has(person.id);
          return (
            <Pressable
              key={person.id}
              accessibilityRole="checkbox"
              accessibilityLabel={name}
              accessibilityState={{ checked }}
              onPress={() => toggle(person)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: spacing.sm,
                borderRadius: radius.md,
                backgroundColor: checked ? colors.primary + '22' : 'transparent',
              }}
            >
              <Text>{name}</Text>
              <Text>{checked ? '✓' : ''}</Text>
            </Pressable>
          );
        })}
        <Button title={t('social.tags.done')} onPress={() => setOpen(false)} />
      </Sheet>
    </View>
  );
}
