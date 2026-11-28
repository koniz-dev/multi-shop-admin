import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { objectId } from '@/lib/access-requests';
import { requirePlatformAdmin } from '@/lib/platform-access';
import prismadb from '@/lib/prismadb';
import { retryRequestEmail, reviewRequest } from '../actions';

const notices: Record<string, string> = {
  reviewed: 'Đã lưu quyết định.',
  'already-reviewed': 'Yêu cầu này đã được xử lý.',
  'workspace-changed': 'Người gửi không còn quyền sở hữu workspace đã chọn. Bạn có thể từ chối và yêu cầu họ đăng ký lại.',
  invalid: 'Hãy chọn một quyết định và giữ lý do tối đa 500 ký tự.',
  retry: 'Đã kiểm tra việc gửi lại. Nếu lần gửi vừa bắt đầu, hãy đợi rồi thử lại.',
  'email-error': 'Không thể xử lý gửi lại email. Vui lòng thử lại.',
  error: 'Chưa thể lưu quyết định. Vui lòng thử lại.',
};
const statuses = { PENDING: 'Chờ duyệt', APPROVED: 'Đã duyệt', REJECTED: 'Từ chối' };
const emailStatuses = { PENDING: 'Chờ gửi', SENT: 'Nhà cung cấp đã nhận', FAILED: 'Gửi lỗi' };
const dateFormat = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
});

export default async function RequestDetail({ params, searchParams }: {
  params: Promise<{ requestId: string }>;
  searchParams: Promise<{ notice?: string }>;
}) {
  await requirePlatformAdmin();
  const [{ requestId }, { notice }] = await Promise.all([params, searchParams]);
  if (!objectId.safeParse(requestId).success) notFound();

  const request = await prismadb.accessRequest.findUnique({
    where: { id: requestId },
    include: { decision: true, emails: { orderBy: { kind: 'asc' } } },
  });
  if (!request) notFound();
  const workspace = request.targetWorkspaceId
    ? await prismadb.workspace.findUnique({
        where: { id: request.targetWorkspaceId },
        select: { name: true },
      })
    : null;
  const message = notice && Object.hasOwn(notices, notice) ? notices[notice] : null;

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8" lang="vi">
      <Link href="/platform" className="underline">Về danh sách yêu cầu</Link>
      <h1 className="break-words text-3xl font-bold">{request.name}</h1>
      {message && <p role="status" className="rounded-md border p-3">{message}</p>}
      <dl className="grid gap-3 rounded-md border p-4 sm:grid-cols-2">
        <div><dt className="font-medium">Loại yêu cầu</dt><dd>{request.kind === 'SHOP' ? 'Mở shop' : 'Mở workspace'}</dd></div>
        <div><dt className="font-medium">Trạng thái</dt><dd>{statuses[request.status]}</dd></div>
        <div><dt className="font-medium">Người đăng ký</dt><dd className="break-words">{request.applicantEmail}</dd></div>
        <div><dt className="font-medium">Ngày gửi</dt><dd>{dateFormat.format(request.createdAt)}</dd></div>
        {request.kind === 'SHOP' && (
          <div>
            <dt className="font-medium">Workspace</dt>
            <dd>{request.targetWorkspaceId ? workspace?.name ?? 'Không còn tồn tại' : request.workspaceName}</dd>
          </div>
        )}
        {request.decision && <>
          <div><dt className="font-medium">Người xử lý</dt><dd className="break-all">{request.decision.reviewerId}</dd></div>
          <div><dt className="font-medium">Thời điểm xử lý</dt><dd>{dateFormat.format(request.decision.createdAt)}</dd></div>
          {request.decision.reason && (
            <div className="sm:col-span-2"><dt className="font-medium">Lý do</dt><dd className="break-words">{request.decision.reason}</dd></div>
          )}
        </>}
      </dl>
      {request.status === 'PENDING' && (
        <form action={reviewRequest.bind(null, request.id)} className="space-y-3 rounded-md border p-4">
          <label className="block space-y-1">
            <span>Lý do (tùy chọn, được gửi cho người đăng ký)</span>
            <textarea name="reason" maxLength={500} rows={3} className="block w-full rounded-md border bg-background p-2" />
          </label>
          <div className="flex flex-wrap gap-3">
            <Button type="submit" name="status" value="APPROVED">Duyệt yêu cầu</Button>
            <Button type="submit" name="status" value="REJECTED" variant="outline">Từ chối yêu cầu</Button>
          </div>
        </form>
      )}
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Email</h2>
        <ul className="divide-y rounded-md border">
          {request.emails.map((email) => (
            <li key={email.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
              <div>
                <p className="font-medium">{email.kind === 'NEW_REQUEST' ? 'Thông báo cho Super Admin' : 'Kết quả cho người đăng ký'}</p>
                <p className="text-sm">{emailStatuses[email.status]} · {email.attempts} lần thử</p>
                {email.lastError && <p className="text-sm text-destructive">{email.lastError}</p>}
              </div>
              {email.status !== 'SENT' && (
                <form action={retryRequestEmail.bind(null, request.id, email.kind)}>
                  <Button type="submit" variant="outline">Gửi lại</Button>
                </form>
              )}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
