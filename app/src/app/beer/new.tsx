import { router, useLocalSearchParams } from 'expo-router';

import { fetchBeerSummary, NewBeerScreen } from '@/features/beers';
import { usePostDraft } from '@/features/posts';

/** /beer/new adds a beer and opens it; with ?for=post it goes into the post being created. */
export default function NewBeer() {
  const {
    name,
    barcode,
    for: purpose,
  } = useLocalSearchParams<{ name?: string; barcode?: string; for?: string }>();
  const done = async (beerId: string) => {
    if (purpose === 'post') {
      const beer = await fetchBeerSummary(beerId);
      if (beer) usePostDraft.getState().setBeer(beer);
      router.back();
    } else {
      router.replace(`/beer/${beerId}`);
    }
  };
  return (
    <NewBeerScreen
      initialName={name}
      initialBarcode={barcode}
      onCreated={(id) => void done(id)}
      onPickExisting={(id) => void done(id)}
    />
  );
}
