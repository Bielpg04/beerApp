import { Pressable } from 'react-native';

import { useTheme } from '@/shared/theme';

import { Text } from './text';

export interface ChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  role?: 'button' | 'radio' | 'tab';
  accessibilityLabel?: string;
  /** Over a map or a photo instead of the screen background. */
  floating?: boolean;
}

/** A small pill to filter or choose; amber when selected. */
export function Chip({
  label,
  selected,
  onPress,
  role = 'button',
  accessibilityLabel = label,
  floating = false,
}: ChipProps) {
  const { colors, radius, spacing } = useTheme();
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={role === 'radio' ? { checked: selected } : { selected }}
      onPress={onPress}
      hitSlop={spacing.sm}
      style={{
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xs,
        borderRadius: radius.full,
        backgroundColor: selected ? colors.primary : floating ? colors.surface : colors.surfaceAlt,
      }}
    >
      <Text variant="label" style={{ color: selected ? colors.onPrimary : colors.text }}>
        {label}
      </Text>
    </Pressable>
  );
}
