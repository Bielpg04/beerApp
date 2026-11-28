import { router } from 'expo-router';
import { useState } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Button, Sheet, Text } from '@/shared/ui';

import { hasDraftContent, initialDraft, usePostDraft, type TaggedPerson } from '../lib/draft';

/** "I was there too": a new draft with the same date and people; the beer is mine to pick. */
export function MeTooButton({ consumedAt, people }: { consumedAt: string; people: TaggedPerson[] }) {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState(false);

  const start = () => {
    usePostDraft.setState({ ...initialDraft, consumedAt, tagged: people });
    setConfirming(false);
    router.push('/new-post');
  };

  return (
    <>
      <Button
        title={t('posts.meToo.open')}
        variant="secondary"
        onPress={() => (hasDraftContent(usePostDraft.getState()) ? setConfirming(true) : start())}
      />
      <Sheet visible={confirming} onClose={() => setConfirming(false)} title={t('posts.meToo.replaceTitle')}>
        <Text muted>{t('posts.meToo.replaceHint')}</Text>
        <Button title={t('posts.meToo.replaceYes')} onPress={start} />
        <Button title={t('common.cancel')} variant="secondary" onPress={() => setConfirming(false)} />
      </Sheet>
    </>
  );
}
