import { requirePlatformAdmin } from '@/lib/platform-access';

export default async function PlatformPage() {
  await requirePlatformAdmin();

  return (
    <main className="mx-auto max-w-5xl p-8">
      <h1 className="text-3xl font-bold">Super Admin</h1>
    </main>
  );
}
