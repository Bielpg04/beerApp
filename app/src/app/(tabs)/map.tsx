import { useIsFocused } from 'expo-router';
import { useState } from 'react';

import { MapScreen } from '@/features/venues';
import { Screen } from '@/shared/ui';

/**
 * Native tabs mount every tab at start. The map waits for its first visit: only then does it ask
 * for the location and download the map and its venues.
 */
export default function Map() {
  const focused = useIsFocused();
  const [visited, setVisited] = useState(focused);
  if (focused && !visited) setVisited(true);
  return visited ? <MapScreen /> : <Screen />;
}
