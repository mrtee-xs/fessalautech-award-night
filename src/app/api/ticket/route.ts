import { NextRequest, NextResponse, connection } from 'next/server';
import { getSupabaseAdminClient, MissingServerConfigError } from '@/lib/supabase/server';
import { normalizeMatric } from '@/lib/validation';

const PUBLIC_TICKET_COLUMNS =
  'ticket_id, full_name, department, level, matric_number, contestant_name, checked_in, checked_in_at, created_at';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };

export async function GET(request: NextRequest) {
  await connection();

  const rawMatric = request.nextUrl.searchParams.get('matric')?.trim() ?? '';
  const rawId = request.nextUrl.searchParams.get('id')?.trim() ?? '';

  if (!rawMatric && !rawId) {
    return NextResponse.json(
      { error: 'Provide a matric number or ticket ID.' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const supabase = getSupabaseAdminClient();

    let query = supabase.from('fessa_registrations').select(PUBLIC_TICKET_COLUMNS);

    if (rawMatric) {
      const normalized = normalizeMatric(rawMatric);
      if (normalized.length < 3) {
        return NextResponse.json(
          { error: 'Enter a valid matric number.' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      query = query.eq('matric_normalized', normalized);
    } else {
      query = query.eq('ticket_id', rawId.toUpperCase());
    }

    const { data, error } = await query.maybeSingle();

    if (error) {
      return NextResponse.json(
        { error: 'Could not look up ticket.' },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: 'No registration found for that matric number.' },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json({ ticket: data }, { status: 200, headers: NO_STORE_HEADERS });
  } catch (err) {
    if (err instanceof MissingServerConfigError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: 503, headers: NO_STORE_HEADERS }
      );
    }
    return NextResponse.json(
      { error: 'Unexpected error retrieving ticket.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
