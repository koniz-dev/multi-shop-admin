import { UserButton } from '@clerk/nextjs';
import { auth } from '@clerk/nextjs/server';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { listOwnedWorkspaces } from '@/lib/access-requests';
import prismadb from '@/lib/prismadb';
import { manageableStores } from '@/lib/store-access';
import { submitAccessRequest } from './actions';

const notices: Record<string, string> = {
  submitted: 'Đã nhận yêu cầu. Bạn có thể theo dõi kết quả tại đây.',
  pending: 'Bạn đang có một yêu cầu chờ duyệt.',
  'slow-down': 'Vui lòng đợi ít nhất một phút giữa hai lần gửi yêu cầu.',
  'workspace-required': 'Hãy chọn workspace bạn sở hữu hoặc nhập tên workspace cho shop đầu tiên.',
  'verify-email': 'Hãy xác minh địa chỉ email chính trong tài khoản trước khi gửi.',
  invalid: 'Hãy kiểm tra loại yêu cầu và tên (từ 2 đến 100 ký tự).',
  error: 'Chưa thể lưu yêu cầu. Vui lòng thử lại.',
};

const statuses = { PENDING: 'Chờ duyệt', APPROVED: 'Đã duyệt', REJECTED: 'Từ chối' };

export default async function RequestsPage({ searchParams }: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  const [{ notice }, workspaces, store, requests] = await Promise.all([
    searchParams,
    listOwnedWorkspaces(userId),
    prismadb.store.findFirst({ where: manageableStores(userId), select: { id: true } }),
    prismadb.accessRequest.findMany({
      where: { applicantId: userId },
      include: { decision: { select: { reason: true } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 20,
    }),
  ]);
  const pending = requests.some((request) => request.status === 'PENDING');
  const message = notice && Object.hasOwn(notices, notice) ? notices[notice] : null;

  return (
    <main className="mx-auto max-w-4xl space-y-8 px-4 py-8" lang="vi">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">Đăng ký workspace hoặc shop</h1>
        <UserButton />
      </header>
      {store && <Link className="inline-block underline" href={`/${store.id}`}>Về quản trị shop</Link>}
      {message && <p role="status" className="rounded-md border p-3">{message}</p>}
      {pending ? <p>Yêu cầu của bạn đang chờ Super Admin duyệt.</p> : (
        <div className="grid gap-4 md:grid-cols-2">
          <form action={submitAccessRequest} className="space-y-4 rounded-md border p-4">
            <input type="hidden" name="kind" value="WORKSPACE" />
            <h2 className="text-lg font-semibold">Mở workspace</h2>
            <label className="block space-y-1">
              <span>Tên workspace</span>
              <Input name="name" required minLength={2} maxLength={100} />
            </label>
            <Button type="submit">Gửi yêu cầu workspace</Button>
          </form>
          <form action={submitAccessRequest} className="space-y-4 rounded-md border p-4">
            <input type="hidden" name="kind" value="SHOP" />
            <h2 className="text-lg font-semibold">Mở shop</h2>
            <label className="block space-y-1">
              <span>Tên shop</span>
              <Input name="name" required minLength={2} maxLength={100} />
            </label>
            {workspaces.length ? (
              <label className="block space-y-1">
                <span>Workspace</span>
                <select name="workspaceId" required className="block w-full rounded-md border bg-background p-2 text-sm">
                  <option value="">Chọn workspace</option>
                  {workspaces.map((workspace) => (
                    <option key={workspace.id} value={workspace.id}>{workspace.name}</option>
                  ))}
                </select>
              </label>
            ) : (
              <label className="block space-y-1">
                <span>Tên workspace cho shop đầu tiên</span>
                <Input name="workspaceName" required minLength={2} maxLength={100} />
              </label>
            )}
            <Button type="submit">Gửi yêu cầu shop</Button>
          </form>
        </div>
      )}
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Yêu cầu gần đây</h2>
        {requests.length === 0 ? <p>Chưa có yêu cầu.</p> : (
          <ul className="divide-y rounded-md border">
            {requests.map((request) => (
              <li key={request.id} className="space-y-1 p-3">
                <p className="font-medium">{request.kind === 'SHOP' ? 'Shop' : 'Workspace'} · {request.name}</p>
                <p className="text-sm">{statuses[request.status]}</p>
                {request.decision?.reason && <p className="text-sm">{request.decision.reason}</p>}
                {request.status === 'APPROVED' && request.createdStoreId && (
                  <Link href={`/${request.createdStoreId}`} className="text-sm underline">Quản trị shop</Link>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
