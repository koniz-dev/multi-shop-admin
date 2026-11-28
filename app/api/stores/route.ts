import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { Prisma, WorkspaceRole } from '@prisma/client';

import prismadb from '@/lib/prismadb';
import { workspaceOwner } from '@/lib/store-access';

export async function POST(req: Request) {
  try {
    const { userId } = await auth();
    const body = await req.json();

    const { name } = body;

    if (!userId) {
      return new NextResponse('Unauthorized', { status: 403 });
    }

    if (!name) {
      return new NextResponse('Name is required', { status: 400 });
    }

    // Preserve the existing create-shop flow until approvals are introduced.
    const bootstrapKey = `personal:${userId}`;
    try {
      await prismadb.workspace.upsert({
        where: { bootstrapKey },
        update: {},
        create: {
          bootstrapKey,
          name,
          members: { create: { userId, role: WorkspaceRole.OWNER } },
        },
      });
    } catch (error) {
      // Concurrent first-shop requests can both attempt to create the workspace.
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') {
        throw error;
      }
    }

    const workspace = await prismadb.workspace.findUnique({
      where: { bootstrapKey, members: { some: workspaceOwner(userId) } },
      select: { id: true },
    });
    if (!workspace) return new NextResponse('Unauthorized', { status: 403 });

    const store = await prismadb.store.create({
      data: {
        name,
        userId,
        workspaceId: workspace.id,
      },
    });

    return NextResponse.json(store);
  } catch (error) {
    console.log('[STORES_POST]', error);
    return new NextResponse('Internal error', { status: 500 });
  }
}
