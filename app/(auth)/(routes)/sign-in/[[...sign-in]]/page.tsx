import { SignIn } from '@clerk/nextjs';

import { ClientOnly } from '@/components/client-only';

export default function Page() {
  return <ClientOnly><SignIn /></ClientOnly>;
}
