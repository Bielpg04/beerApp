import type { ReactNode } from 'react';

import { Screen } from './screen';
import { Text } from './text';

export interface EmptyStateProps {
  emoji: string;
  title: string;
  message?: string;
  children?: ReactNode;
}

export function EmptyState({ emoji, title, message, children }: EmptyStateProps) {
  return (
    <Screen style={{ alignItems: 'center', justifyContent: 'center' }}>
      <Text
        style={{ fontSize: 56, lineHeight: 68 }}
        accessibilityElementsHidden
        importantForAccessibility="no"
      >
        {emoji}
      </Text>
      <Text variant="title" accessibilityRole="header" style={{ textAlign: 'center' }}>
        {title}
      </Text>
      {message ? (
        <Text muted style={{ textAlign: 'center' }}>
          {message}
        </Text>
      ) : null}
      {children}
    </Screen>
  );
}
