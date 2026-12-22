import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { supabase } from '@/shared/lib/supabase';

/** Deletes my photos and my account on the server (the database cascades). */
export async function deleteMyAccount(): Promise<void> {
  const { error } = await supabase.functions.invoke('delete-account', { method: 'POST' });
  if (error) throw error;
}

/** Writes everything I have in the app to a JSON file and opens the share sheet with it. */
export async function exportMyData(dialogTitle: string): Promise<void> {
  const { data, error } = await supabase.rpc('export_my_data');
  if (error) throw error;
  const file = new File(Paths.cache, `beerapp-${new Date().toISOString().slice(0, 10)}.json`);
  file.create({ overwrite: true });
  file.write(JSON.stringify(data, null, 2));
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle });
}
