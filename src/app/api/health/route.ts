import { NextResponse, connection } from 'next/server';
import { isExcoPasswordConfigured } from '@/lib/excoAuth';
import { getSupabaseUrl, isSupabaseAdminConfigured } from '@/lib/supabase/server';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };

export async function GET() {
  await connection();

  const hasSupabaseUrl = Boolean(getSupabaseUrl());
  const hasSupabaseSecretKey = isSupabaseAdminConfigured();
  const hasExcoPassword = isExcoPasswordConfigured();

  return NextResponse.json(
    {
      ok: hasSupabaseUrl && hasSupabaseSecretKey && hasExcoPassword,
      hasSupabaseUrl,
      hasSupabaseSecretKey,
      hasExcoPassword,
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}
