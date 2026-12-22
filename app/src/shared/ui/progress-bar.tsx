import { View } from 'react-native';

import { useTheme } from '@/shared/theme';

/** A thin progress bar from 0 to 1. */
export function ProgressBar({ value }: { value: number }) {
  const { colors, radius } = useTheme();
  return (
    <View
      style={{ height: 8, borderRadius: radius.full, backgroundColor: colors.surfaceAlt, overflow: 'hidden' }}
    >
      <View
        style={{
          width: `${Math.min(100, Math.max(0, value * 100))}%`,
          height: 8,
          backgroundColor: colors.primary,
        }}
      />
    </View>
  );
}
