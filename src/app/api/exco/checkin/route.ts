import { NextRequest, NextResponse } from 'next/server';
import { isExcoAuthenticated } from '@/lib/excoAuth';
import { getSupabaseAdminClient, MissingServerConfigError } from '@/lib/supabase/server';
import { normalizeMatric } from '@/lib/validation';

const PUBLIC_TICKET_COLUMNS =
  'ticket_id, full_name, department, level, matric_number, contestant_name, checked_in, checked_in_at, created_at';

export async function POST(request: NextRequest) {
  const authenticated = await isExcoAuthenticated();
  if (!authenticated) {
    return NextResponse.json({ error: 'Exco authentication required.' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const rawCode =
    body && typeof body === 'object' && typeof (body as Record<string, unknown>).code === 'string'
      ? ((body as Record<string, unknown>).code as string).trim()
      : '';

  if (!rawCode) {
    return NextResponse.json({ error: 'Scan a QR code or enter a ticket ID.' }, { status: 400 });
  }

  const codeUpper = rawCode.toUpperCase();

  try {
    const supabase = getSupabaseAdminClient();
    const nowIso = new Date().toISOString();

    // 1. Atomic check-in by exact ticket_id
    const { data: updatedByTicket, error: updateError } = await supabase
      .from('fessa_registrations')
      .update({
        checked_in: true,
        checked_in_at: nowIso,
      })
      .eq('ticket_id', codeUpper)
      .eq('checked_in', false)
      .select(PUBLIC_TICKET_COLUMNS)
      .maybeSingle();

    if (updateError) {
      return NextResponse.json({ error: 'Check-in lookup failed.' }, { status: 500 });
    }

    if (updatedByTicket) {
      return NextResponse.json({ status: 'checked_in', ticket: updatedByTicket }, { status: 200 });
    }

    // 2. Check if ticket_id already existed & was used
    const { data: existingByTicket, error: existingTicketError } = await supabase
      .from('fessa_registrations')
      .select(PUBLIC_TICKET_COLUMNS)
      .eq('ticket_id', codeUpper)
      .maybeSingle();

    if (existingTicketError) {
      return NextResponse.json({ error: 'Check-in verification failed.' }, { status: 500 });
    }

    if (existingByTicket) {
      return NextResponse.json(
        { status: 'already_used', ticket: existingByTicket },
        { status: 200 }
      );
    }

    // 3. Fallback: if exco typed a matric number manually (not a FESSA-* code)
    if (!codeUpper.startsWith('FESSA-')) {
      const normalized = normalizeMatric(rawCode);
      if (normalized.length >= 3) {
        const { data: updatedByMatric } = await supabase
          .from('fessa_registrations')
          .update({
            checked_in: true,
            checked_in_at: nowIso,
          })
          .eq('matric_normalized', normalized)
          .eq('checked_in', false)
          .select(PUBLIC_TICKET_COLUMNS)
          .maybeSingle();

        if (updatedByMatric) {
          return NextResponse.json(
            { status: 'checked_in', ticket: updatedByMatric },
            { status: 200 }
          );
        }

        const { data: existingByMatric } = await supabase
          .from('fessa_registrations')
          .select(PUBLIC_TICKET_COLUMNS)
          .eq('matric_normalized', normalized)
          .maybeSingle();

        if (existingByMatric) {
          return NextResponse.json(
            { status: 'already_used', ticket: existingByMatric },
            { status: 200 }
          );
        }
      }
    }

    return NextResponse.json({ status: 'not_found', code: codeUpper }, { status: 200 });
  } catch (err) {
    if (err instanceof MissingServerConfigError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 503 });
    }
    return NextResponse.json({ error: 'Unexpected error during check-in.' }, { status: 500 });
  }
}
