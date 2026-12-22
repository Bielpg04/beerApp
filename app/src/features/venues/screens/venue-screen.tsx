import { Screen } from '@/shared/ui';

import { VenueDetails } from '../components/venue-details';

export function VenueScreen({ id }: { id: string }) {
  return (
    <Screen scroll>
      <VenueDetails id={id} />
    </Screen>
  );
}
