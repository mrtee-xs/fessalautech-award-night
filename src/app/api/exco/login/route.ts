import { NextRequest, NextResponse } from 'next/server';
import {
  createExcoSessionToken,
  getExcoCookieOptions,
  isExcoPasswordConfigured,
  isHttpsRequest,
  verifyExcoPassword,
} from '@/lib/excoAuth';

export async function POST(request: NextRequest) {
  if (!isExcoPasswordConfigured()) {
    return NextResponse.json(
      {
        error: 'EXCO_PASSWORD is not configured on the server yet.',
        code: 'MISSING_EXCO_PASSWORD',
      },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const password =
    body && typeof body === 'object' && typeof (body as Record<string, unknown>).password === 'string'
      ? ((body as Record<string, unknown>).password as string)
      : '';

  if (!verifyExcoPassword(password)) {
    return NextResponse.json({ error: 'Incorrect exco password.' }, { status: 401 });
  }

  const token = createExcoSessionToken();
  const response = NextResponse.json({ authenticated: true }, { status: 200 });
  response.cookies.set({
    ...getExcoCookieOptions(isHttpsRequest(request)),
    value: token,
  });

  return response;
}
