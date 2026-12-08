import { Redirect } from 'expo-router';
import { useData } from '@/state/data';
import { useSession } from '@/state/session';

export default function Index() {
  const session = useSession((s) => s.session);
  const onboarded = useData((s) => s.onboarded);
  if (!session) return <Redirect href="/welcome" />;
  return <Redirect href={onboarded ? '/home' : '/onboarding'} />;
}
