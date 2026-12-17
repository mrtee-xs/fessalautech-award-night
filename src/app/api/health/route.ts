import { NextResponse, connection } from 'next/server';
import { isExcoPasswordConfigured } from '@/lib/excoAuth';
import {
  getSupabaseUrl,
  isDeletedSupabaseProjectUrl,
  isSupabaseAdminConfigured,
} from '@/lib/supabase/server';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };

export async function GET() {
  await connection();

  const pointsToDeletedProject = isDeletedSupabaseProjectUrl();
  let hasSupabaseUrl = false;
  try {
    hasSupabaseUrl = Boolean(getSupabaseUrl());
  } catch {
    hasSupabaseUrl = false;
  }

  const hasSupabaseSecretKey = isSupabaseAdminConfigured();
  const hasExcoPassword = isExcoPasswordConfigured();

  return NextResponse.json(
    {
      ok: hasSupabaseUrl && !pointsToDeletedProject && hasSupabaseSecretKey && hasExcoPassword,
      hasSupabaseUrl,
      pointsToDeletedProject,
      hasSupabaseSecretKey,
      hasExcoPassword,
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}
