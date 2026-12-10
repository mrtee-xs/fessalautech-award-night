import { NextResponse, connection } from 'next/server';
import { isExcoAuthenticated } from '@/lib/excoAuth';

export async function GET() {
  await connection();
  const authenticated = await isExcoAuthenticated();
  return NextResponse.json(
    { authenticated },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
}
