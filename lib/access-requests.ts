import { AccessRequestKind, AccessRequestStatus, Prisma } from '@prisma/client';
import { z } from 'zod';

import type { Locale } from '@/i18n/config';
import prismadb from '@/lib/prismadb';
import { workspaceOwner } from '@/lib/store-access';

export const objectId = z.string().regex(/^[a-f\d]{24}$/i);

export function listOwnedWorkspaces(userId: string) {
  return prismadb.workspace.findMany({
    where: { members: { some: workspaceOwner(userId) } },
    select: { id: true, name: true },
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
  });
}

const requestInput = z.object({
  kind: z.nativeEnum(AccessRequestKind),
  name: z.string().trim().min(2).max(100),
  workspaceId: z.union([objectId, z.literal('')]),
  workspaceName: z.string().trim().max(100),
});

export async function createAccessRequest(applicantId: string, applicantEmail: string, locale: Locale, form: FormData) {
  const input = requestInput.safeParse({
    kind: form.get('kind'),
    name: form.get('name'),
    workspaceId: form.get('workspaceId') ?? '',
    workspaceName: form.get('workspaceName') ?? '',
  });
  if (!input.success) return { notice: 'invalid' } as const;

  const latest = await prismadb.accessRequest.findFirst({
    where: { applicantId },
    orderBy: { createdAt: 'desc' },
    select: { createdAt: true, status: true },
  });
  if (latest?.status === 'PENDING') return { notice: 'pending' } as const;
  if (latest && Date.now() - latest.createdAt.getTime() < 60_000) {
    return { notice: 'slow-down' } as const;
  }

  const { kind, name, workspaceId, workspaceName } = input.data;
  let targetWorkspaceId: string | undefined;
  let newWorkspaceName: string | undefined;
  if (kind === 'SHOP') {
    const owned = await listOwnedWorkspaces(applicantId);
    if (owned.length) {
      if (!owned.some((workspace) => workspace.id === workspaceId)) {
        return { notice: 'workspace-required' } as const;
      }
      targetWorkspaceId = workspaceId;
    } else {
      if (workspaceId || workspaceName.length < 2) return { notice: 'workspace-required' } as const;
      newWorkspaceName = workspaceName;
    }
  }

  try {
    const request = await prismadb.accessRequest.create({
      data: {
        submissionKey: `pending:${applicantId}`,
        applicantId,
        applicantEmail,
        locale,
        kind,
        name,
        targetWorkspaceId,
        workspaceName: newWorkspaceName,
        emails: { create: { kind: 'NEW_REQUEST' } },
      },
      select: { id: true },
    });
    return { id: request.id, notice: 'submitted' } as const;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return { notice: 'pending' } as const;
    }
    throw error;
  }
}

class WorkspaceAccessChanged extends Error {}

export async function decideAccessRequest(
  requestId: string,
  reviewerId: string,
  status: 'APPROVED' | 'REJECTED',
  reason?: string,
) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await prismadb.$transaction(async (tx) => {
        const request = await tx.accessRequest.findUnique({ where: { id: requestId } });
        if (!request || request.status !== AccessRequestStatus.PENDING) return 'already-reviewed';

        // Reserve the decision before provisioning. All writes roll back together.
        const claim = await tx.accessRequest.updateMany({
          where: { id: requestId, status: 'PENDING' },
          data: { status, submissionKey: `resolved:${requestId}` },
        });
        if (!claim.count) return 'already-reviewed';

        if (status === 'APPROVED') {
          let workspaceId = request.targetWorkspaceId;
          if (workspaceId) {
            const workspace = await tx.workspace.findUnique({
              where: { id: workspaceId, members: { some: workspaceOwner(request.applicantId) } },
              select: { id: true },
            });
            if (!workspace) throw new WorkspaceAccessChanged();
          } else {
            const workspace = await tx.workspace.create({
              data: {
                name: request.workspaceName ?? request.name,
                members: { create: { userId: request.applicantId, role: 'OWNER' } },
              },
              select: { id: true },
            });
            workspaceId = workspace.id;
          }

          const store = request.kind === 'SHOP'
            ? await tx.store.create({
                data: {
                  name: request.name,
                  userId: request.applicantId,
                  workspaceId,
                  status: 'DRAFT',
                },
                select: { id: true },
              })
            : null;
          await tx.accessRequest.update({
            where: { id: requestId },
            data: { createdWorkspaceId: workspaceId, createdStoreId: store?.id },
          });
        }

        await tx.accessDecision.create({ data: { requestId, reviewerId, status, reason } });
        await tx.accessEmail.create({ data: { requestId, kind: 'DECISION' } });
        return 'reviewed';
      });
    } catch (error) {
      if (error instanceof WorkspaceAccessChanged) return 'workspace-changed';
      if (!(error instanceof Prisma.PrismaClientKnownRequestError)
          || error.code !== 'P2034' || attempt >= 3) throw error;
    }
  }
}
