import { auth } from '@clerk/nextjs/server';
import { type Prisma, WorkspaceRole } from '@prisma/client';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';

import prismadb from '@/lib/prismadb';

export function workspaceOwner(userId: string): Prisma.WorkspaceMemberWhereInput {
  return { userId, role: WorkspaceRole.OWNER };
}

export function manageableStores(userId: string): Prisma.StoreWhereInput {
  return {
    OR: [
      {
        userId,
        OR: [{ workspaceId: null }, { workspaceId: { isSet: false } }],
      },
      { workspace: { is: { members: { some: workspaceOwner(userId) } } } },
    ],
  };
}

export function findManagedStore(userId: string, storeId: string) {
  if (!/^[a-f\d]{24}$/i.test(storeId)) return null;
  return prismadb.store.findFirst({
    where: { id: storeId, ...manageableStores(userId) },
  });
}

/** Shops whose pages the user can open. Every change checks manageableStores instead. */
export function viewableStores(userId: string): Prisma.StoreWhereInput {
  return {
    OR: [
      manageableStores(userId),
      { workspace: { is: { members: { some: { userId, role: WorkspaceRole.DEMO } } } } },
    ],
  };
}

// Layouts and pages can render in parallel, so each page checks access before
// reading shop data. React shares the result within the current render.
export const requireViewableStore = cache(async (storeId: string) => {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  if (!/^[a-f\d]{24}$/i.test(storeId)) notFound();
  const [store, managed] = await Promise.all([
    prismadb.store.findFirst({ where: { id: storeId, ...viewableStores(userId) } }),
    findManagedStore(userId, storeId),
  ]);
  if (!store) notFound();

  return { ...store, readOnly: !managed };
});
