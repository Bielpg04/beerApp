import { OnboardingNotice } from '@/features/about';
import { AgeScreen } from '@/features/profile';

export default function AgeRoute() {
  return <AgeScreen footer={<OnboardingNotice />} />;
}
