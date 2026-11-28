import { NextResponse } from 'next/server';

export async function POST() {
  return NextResponse.json(
    { message: 'Shop creation requires approval.', requestUrl: '/requests' },
    { status: 410 },
  );
}
