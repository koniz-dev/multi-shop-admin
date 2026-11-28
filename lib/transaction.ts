import { Prisma } from '@prisma/client';

import prismadb from '@/lib/prismadb';

export async function transaction<T>(run: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await prismadb.$transaction(run);
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2034' || attempt >= 3) {
        throw error;
      }
    }
  }
}
