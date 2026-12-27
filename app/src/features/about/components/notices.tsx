import { openBrowserAsync } from 'expo-web-browser';
import { View } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { LEGAL_URLS, RESPONSIBLE_URL } from '@/shared/lib/links';
import { useTheme } from '@/shared/theme';
import { Card, Text } from '@/shared/ui';

export function Link({ label, url }: { label: string; url: string }) {
  const { colors } = useTheme();
  return (
    <Text
      accessibilityRole="link"
      accessibilityLabel={label}
      onPress={() => void openBrowserAsync(url)}
      variant="label"
      style={{ color: colors.primaryText }}
    >
      {label}
    </Text>
  );
}

/** "Drink responsibly" (US-1404), with a link to official information. */
export function ResponsibleDrinking() {
  const { t } = useTranslation();
  return (
    <Card>
      <View style={{ gap: 8 }}>
        <Text variant="label">{t('responsible.title')}</Text>
        <Text>{t('responsible.message')}</Text>
        <Link label={t('responsible.more')} url={RESPONSIBLE_URL} />
      </View>
    </Card>
  );
}

/** Privacy policy and terms (US-1403). */
export function LegalLinks() {
  const { t } = useTranslation();
  return (
    <View style={{ gap: 8 }}>
      <Link label={t('legal.privacy')} url={LEGAL_URLS.privacy} />
      <Link label={t('legal.terms')} url={LEGAL_URLS.terms} />
    </View>
  );
}

/** Under the age form: the responsible drinking notice and what you agree to by signing up. */
export function OnboardingNotice() {
  const { t } = useTranslation();
  return (
    <View style={{ gap: 12 }}>
      <ResponsibleDrinking />
      <Text variant="caption" muted>
        {t('legal.agree')}
      </Text>
      <LegalLinks />
    </View>
  );
}
