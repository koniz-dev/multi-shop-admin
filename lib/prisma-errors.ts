import { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';

export function isMissingRecord(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025';
}

// Lets the dashboard explain a refusal instead of reporting a server fault.
export function conflictResponse(error: unknown) {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return null;
  if (error.code === 'P2002') return new NextResponse('Already exists', { status: 409 });
  if (error.code === 'P2003' || error.code === 'P2014') return new NextResponse('Still in use', { status: 409 });
  return null;
}
