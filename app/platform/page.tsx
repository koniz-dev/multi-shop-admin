import Link from 'next/link';

import { requirePlatformAdmin } from '@/lib/platform-access';
import prismadb from '@/lib/prismadb';

const filters = { pending: 'PENDING', approved: 'APPROVED', rejected: 'REJECTED' } as const;
const labels = { pending: 'Chờ duyệt', approved: 'Đã duyệt', rejected: 'Từ chối' };
const pageSize = 25;

export default async function PlatformPage({ searchParams }: {
  searchParams: Promise<{ status?: string; page?: string }>;
}) {
  await requirePlatformAdmin();
  const params = await searchParams;
  const filter = params.status && Object.hasOwn(filters, params.status)
    ? params.status as keyof typeof filters
    : 'pending';
  const requestedPage = Number(params.page);
  const page = Number.isSafeInteger(requestedPage) && requestedPage >= 1 && requestedPage <= 10_000
    ? requestedPage
    : 1;
  const requests = await prismadb.accessRequest.findMany({
    where: { status: filters[filter] },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    skip: (page - 1) * pageSize,
    take: pageSize + 1,
    select: { id: true, kind: true, name: true, applicantEmail: true },
  });

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8" lang="vi">
      <h1 className="text-3xl font-bold">Super Admin</h1>
      <Link href="/platform/shops" className="inline-block underline">Shop và API key</Link>
      <h2 className="text-xl font-semibold">Yêu cầu đăng ký</h2>
      <nav aria-label="Lọc theo trạng thái" className="flex flex-wrap gap-4">
        {(Object.keys(filters) as (keyof typeof filters)[]).map((key) => (
          <Link key={key} href={`/platform?status=${key}`} aria-current={key === filter ? 'page' : undefined}
            className={key === filter ? 'font-semibold underline' : 'underline'}>
            {labels[key]}
          </Link>
        ))}
      </nav>
      {requests.length === 0 ? <p>Không có yêu cầu trên trang này.</p> : (
        <ul className="divide-y rounded-md border">
          {requests.slice(0, pageSize).map((request) => (
            <li key={request.id}>
              <Link href={`/platform/requests/${request.id}`} className="block space-y-1 p-4 hover:bg-muted">
                <p className="font-medium">{request.kind === 'SHOP' ? 'Shop' : 'Workspace'} · {request.name}</p>
                <p className="break-words text-sm text-muted-foreground">{request.applicantEmail}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <nav aria-label="Phân trang" className="flex gap-4">
        {page > 1 && <Link className="underline" href={`/platform?status=${filter}&page=${page - 1}`}>Trang trước</Link>}
        {requests.length > pageSize && page < 10_000 && (
          <Link className="underline" href={`/platform?status=${filter}&page=${page + 1}`}>Trang sau</Link>
        )}
      </nav>
    </main>
  );
}
