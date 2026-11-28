import { useLocalSearchParams } from 'expo-router';

import { BeerScreen } from '@/features/beers';
import { BeerHistory } from '@/features/feed';

export default function Beer() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <BeerScreen id={id}>
      <BeerHistory beerId={id} />
    </BeerScreen>
  );
}
