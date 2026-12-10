import { NextRequest, NextResponse } from 'next/server';
import { getExcoCookieOptions, isHttpsRequest } from '@/lib/excoAuth';

export async function POST(request: NextRequest) {
  const response = NextResponse.json({ authenticated: false }, { status: 200 });
  response.cookies.set({
    ...getExcoCookieOptions(isHttpsRequest(request)),
    value: '',
    maxAge: 0,
  });
  return response;
}
