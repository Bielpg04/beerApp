import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { ScanButton } from '@/features/beers';
import { useFriendshipActions } from '@/features/social';
import { useTranslation } from '@/shared/i18n';
import { avatarUrl } from '@/shared/lib/avatars';
import { useDebounced } from '@/shared/lib/use-debounced';
import { useTheme } from '@/shared/theme';
import { Avatar, Button, Input, Screen, Text } from '@/shared/ui';

import { useSearch, type SearchResult, type SearchScope } from '../api/search';
import { useRecentSearches } from '../lib/recent';

const SCOPES: SearchScope[] = ['all', 'people', 'beers'];

/** One field for people and beers, with tabs, recent searches and direct actions. */
export function SearchScreen() {
  const { t } = useTranslation();
  const { colors, radius, spacing } = useTheme();
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<SearchScope>('all');
  const debounced = useDebounced(query, 300);
  const results = useSearch(debounced, scope);
  const { recent, remember, clear } = useRecentSearches();
  const searching = query.trim().replace('@', '').length >= 2;
  const open = (path: `/beer/${string}` | `/user/${string}`) => {
    remember(query);
    router.push(path);
  };

  return (
    <Screen scroll>
      <Input
        label={t('search.label')}
        placeholder={t('search.placeholder')}
        value={query}
        onChangeText={setQuery}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
      />
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', gap: spacing.sm }}>
        {SCOPES.map((s) => (
          <Pressable
            key={s}
            accessibilityRole="tab"
            accessibilityLabel={t(`search.tabs.${s}`)}
            accessibilityState={{ selected: scope === s }}
            onPress={() => setScope(s)}
            style={{
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.xs,
              borderRadius: radius.full,
              backgroundColor: scope === s ? colors.primary : colors.surfaceAlt,
            }}
          >
            <Text variant="label">{t(`search.tabs.${s}`)}</Text>
          </Pressable>
        ))}
      </View>

      {!searching ? (
        <View style={{ gap: spacing.sm }}>
          {recent.length > 0 ? (
            <>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text variant="label" muted>
                  {t('search.recent')}
                </Text>
                <Button title={t('search.clearRecent')} variant="ghost" onPress={clear} />
              </View>
              {recent.map((term) => (
                <Pressable
                  key={term}
                  accessibilityRole="button"
                  accessibilityLabel={term}
                  onPress={() => setQuery(term)}
                >
                  <Text>🕘 {term}</Text>
                </Pressable>
              ))}
            </>
          ) : (
            <Text muted>{t('search.hint')}</Text>
          )}
          <ScanButton />
        </View>
      ) : results.data?.length === 0 ? (
        <View style={{ gap: spacing.sm }}>
          <Text muted>{t('search.empty')}</Text>
          {scope !== 'people' ? (
            <Button
              title={t('beers.new.add')}
              variant="secondary"
              onPress={() => router.push(`/beer/new?name=${encodeURIComponent(query.trim())}`)}
            />
          ) : null}
        </View>
      ) : (
        results.data?.map((result) => (
          <ResultRow
            key={`${result.kind}-${result.id}`}
            result={result}
            onOpen={() => open(result.kind === 'beer' ? `/beer/${result.id}` : `/user/${result.id}`)}
          />
        ))
      )}
    </Screen>
  );
}

function ResultRow({ result, onOpen }: { result: SearchResult; onOpen: () => void }) {
  const { t } = useTranslation();
  const { colors, radius, spacing } = useTheme();
  const { send } = useFriendshipActions();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={result.title}
        onPress={onOpen}
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 52 }}
      >
        {result.kind === 'person' ? (
          <Avatar name={result.title} uri={avatarUrl(result.image)} size={40} />
        ) : result.image ? (
          <Image
            source={result.image}
            contentFit="contain"
            style={{ width: 40, height: 40, borderRadius: radius.sm }}
          />
        ) : (
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: radius.sm,
              backgroundColor: colors.surfaceAlt,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text>🍺</Text>
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text variant="label" numberOfLines={1}>
            {result.title}
          </Text>
          <Text variant="caption" muted numberOfLines={1}>
            {result.subtitle}
          </Text>
        </View>
      </Pressable>
      {result.kind === 'person' && result.relationship === 'none' && !send.isSuccess ? (
        <Button
          title={t('social.friendship.add')}
          variant="secondary"
          loading={send.isPending}
          onPress={() => send.mutate(result.id)}
        />
      ) : result.kind === 'person' && (result.relationship === 'outgoing' || send.isSuccess) ? (
        <Text variant="caption" muted>
          {t('social.friendship.sent')}
        </Text>
      ) : null}
    </View>
  );
}
