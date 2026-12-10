import { NextResponse, connection } from 'next/server';
import {
  getSupabaseAdminClient,
  getSupabasePublicClient,
  isSupabaseAdminConfigured,
  MissingServerConfigError,
} from '@/lib/supabase/server';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };

export async function GET() {
  await connection();

  try {
    const supabase = isSupabaseAdminConfigured()
      ? getSupabaseAdminClient()
      : getSupabasePublicClient();

    const { data, error } = await supabase
      .from('fessa_contestants')
      .select('id, name, category, is_active, sort_order')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true });

    if (error) {
      return NextResponse.json(
        { error: 'Unable to load contestants right now.' },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      { contestants: data ?? [] },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    if (err instanceof MissingServerConfigError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: 503, headers: NO_STORE_HEADERS }
      );
    }
    return NextResponse.json(
      { error: 'Unexpected error loading contestants.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
