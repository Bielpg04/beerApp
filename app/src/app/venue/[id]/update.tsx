import { useLocalSearchParams } from 'expo-router';

import { MenuUpdateScreen } from '@/features/venues';

type Serving = 'tap' | 'bottle' | 'can';

export default function VenueUpdateRoute() {
  const { id, beer, name, serving } = useLocalSearchParams<{
    id: string;
    beer?: string;
    name?: string;
    serving?: string;
  }>();
  const s = serving === 'tap' || serving === 'bottle' || serving === 'can' ? (serving as Serving) : undefined;
  return <MenuUpdateScreen venueId={id} beerId={beer} beerName={name} serving={s} />;
}
