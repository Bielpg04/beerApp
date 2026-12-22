import { Stack, useLocalSearchParams } from 'expo-router';

import { GroupBeersScreen } from '@/features/stats';

export default function StatsGroupRoute() {
  const { user, dimension, key, label } = useLocalSearchParams<{
    user: string;
    dimension: 'country' | 'brewery' | 'style';
    key: string;
    label: string;
  }>();
  return (
    <>
      <Stack.Screen options={{ title: label ?? '' }} />
      <GroupBeersScreen userId={user} dimension={dimension} groupKey={key} label={label ?? ''} />
    </>
  );
}
