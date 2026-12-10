import { NextRequest, NextResponse } from 'next/server';
import { DIRECT_INVITE_LABEL } from '@/config/event';
import { getSupabaseAdminClient, MissingServerConfigError } from '@/lib/supabase/server';
import { generateTicketId, validateRegistrationInput } from '@/lib/validation';

const PUBLIC_TICKET_COLUMNS =
  'ticket_id, full_name, department, level, matric_number, contestant_name, checked_in, checked_in_at, created_at';

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = validateRegistrationInput(body);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: parsed.error, field: parsed.field },
      { status: 400 }
    );
  }

  const input = parsed.data;

  try {
    const supabase = getSupabaseAdminClient();

    let resolvedContestantId: number | null = null;
    let resolvedContestantName: string = DIRECT_INVITE_LABEL;

    if (input.contestantId !== null) {
      const { data: contestant, error: contestantError } = await supabase
        .from('fessa_contestants')
        .select('id, name, is_active')
        .eq('id', input.contestantId)
        .eq('is_active', true)
        .maybeSingle();

      if (contestantError) {
        return NextResponse.json(
          { error: 'Could not verify selected contestant.' },
          { status: 500 }
        );
      }

      if (!contestant) {
        return NextResponse.json(
          { error: 'Selected contestant is no longer available.', field: 'contestantId' },
          { status: 400 }
        );
      }

      resolvedContestantId = contestant.id;
      resolvedContestantName = contestant.name;
    }

    // Fast duplicate matric pre-check so normal duplicates get an immediate clear response
    const { data: existingMatric } = await supabase
      .from('fessa_registrations')
      .select('matric_number')
      .eq('matric_normalized', input.matricNormalized)
      .maybeSingle();

    if (existingMatric) {
      return NextResponse.json(
        {
          code: 'DUPLICATE_MATRIC',
          error: 'This matric number is already registered. Open your existing ticket instead.',
          matricNumber: existingMatric.matric_number,
          matricNormalized: input.matricNormalized,
        },
        { status: 409 }
      );
    }

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const ticketId = generateTicketId();

      const { data: created, error: insertError } = await supabase
        .from('fessa_registrations')
        .insert({
          ticket_id: ticketId,
          full_name: input.fullName,
          department: input.department,
          level: input.level,
          matric_number: input.matricNumber,
          matric_normalized: input.matricNormalized,
          whatsapp_number: input.whatsappNumber,
          contestant_id: resolvedContestantId,
          contestant_name: resolvedContestantName,
        })
        .select(PUBLIC_TICKET_COLUMNS)
        .single();

      if (!insertError && created) {
        return NextResponse.json({ ticket: created }, { status: 201 });
      }

      if (insertError?.code === '23505') {
        const errDetail = `${insertError.message} ${insertError.details ?? ''}`.toLowerCase();
        if (errDetail.includes('ticket_id')) {
          continue;
        }
        return NextResponse.json(
          {
            code: 'DUPLICATE_MATRIC',
            error: 'This matric number is already registered. Open your existing ticket instead.',
            matricNumber: input.matricNumber,
            matricNormalized: input.matricNormalized,
          },
          { status: 409 }
        );
      }

      return NextResponse.json(
        { error: 'Failed to save registration. Please try again.' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { error: 'Could not generate a unique ticket ID. Please try again.' },
      { status: 500 }
    );
  } catch (err) {
    if (err instanceof MissingServerConfigError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 503 });
    }
    return NextResponse.json(
      { error: 'Unexpected server error while registering.' },
      { status: 500 }
    );
  }
}
