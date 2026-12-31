import { WorkspaceRole } from '@prisma/client';

import { platformAdminIds } from '@/lib/platform-access';
import prismadb from '@/lib/prismadb';

/** Anyone may sign in as this member, so an account with any other access never qualifies. */
export async function findDemoUserId() {
  const member = await prismadb.workspaceMember.findFirst({
    where: { role: WorkspaceRole.DEMO, workspace: { is: { stores: { some: { status: 'PUBLISHED' } } } } },
    orderBy: { createdAt: 'asc' },
    select: { userId: true },
  });
  if (!member || platformAdminIds().includes(member.userId)) return null;
  const [owned, shops] = await Promise.all([
    prismadb.workspaceMember.count({ where: { userId: member.userId, role: { not: WorkspaceRole.DEMO } } }),
    prismadb.store.count({ where: { userId: member.userId } }),
  ]);
  return owned || shops ? null : member.userId;
}

export async function isDemoUser(userId: string) {
  return await prismadb.workspaceMember.count({ where: { userId, role: WorkspaceRole.DEMO } }) > 0;
}

/** The made-up buyers of the sample shop. A visitor who tries the checkout leaves a real address. */
export const sampleBuyer = { customerEmail: { endsWith: '@example.com' } };
const hidden = '•••';

export function hideBuyer<T extends { customerName: string | null; customerEmail: string | null; phone: string; address: string }>(order: T): T {
  if (order.customerEmail?.endsWith(sampleBuyer.customerEmail.endsWith)) return order;
  return { ...order, customerName: hidden, customerEmail: null, phone: hidden, address: hidden };
}
