import { NextRequest, NextResponse } from 'next/server';
import { DIRECT_INVITE_LABEL } from '@/config/event';
import { isExcoAuthenticated } from '@/lib/excoAuth';
import { getSupabaseAdminClient, MissingServerConfigError } from '@/lib/supabase/server';
import { formatMatricDisplay, isValidTicketIdFormat, normalizeMatric } from '@/lib/validation';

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

  const input = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const rawCode = typeof input.code === 'string' ? input.code.trim() : '';
  const action = typeof input.action === 'string' ? input.action.trim() : '';

  if (!rawCode) {
    return NextResponse.json({ error: 'Scan a QR code or enter a ticket ID.' }, { status: 400 });
  }

  const codeUpper = rawCode.toUpperCase();

  try {
    const supabase = getSupabaseAdminClient();
    const nowIso = new Date().toISOString();

    if (action === 'rescue_admit') {
      if (!isValidTicketIdFormat(codeUpper)) {
        return NextResponse.json(
          { error: 'Only valid FESSA-26-XXXXXX ticket codes can be rescued.' },
          { status: 400 }
        );
      }

      const rawFullName =
        typeof input.fullName === 'string' ? input.fullName.trim().replace(/\s+/g, ' ') : '';
      const fullName =
        rawFullName.length >= 2 ? rawFullName.slice(0, 120) : `Pre-Reset Pass (${codeUpper})`;

      const rawMatric =
        typeof input.matricNumber === 'string' ? formatMatricDisplay(input.matricNumber) : '';
      const candidateNormalized = normalizeMatric(rawMatric);
      const matricNumber =
        rawMatric.length >= 3 && rawMatric.length <= 40 && candidateNormalized.length >= 3
          ? rawMatric
          : codeUpper;
      const matricNormalized = normalizeMatric(matricNumber);

      let resolvedContestantId: number | null = null;
      let resolvedContestantName: string = DIRECT_INVITE_LABEL;

      const rawContestantId = input.contestantId;
      if (
        rawContestantId !== undefined &&
        rawContestantId !== null &&
        rawContestantId !== '' &&
        rawContestantId !== 'none'
      ) {
        const parsedId = Number(rawContestantId);
        if (Number.isInteger(parsedId) && parsedId > 0) {
          const { data: contestant } = await supabase
            .from('fessa_contestants')
            .select('id, name')
            .eq('id', parsedId)
            .maybeSingle();

          if (contestant) {
            resolvedContestantId = contestant.id;
            resolvedContestantName = contestant.name;
          }
        }
      }

      const { data: created, error: insertError } = await supabase
        .from('fessa_registrations')
        .insert({
          ticket_id: codeUpper,
          full_name: fullName,
          department: 'Pre-Reset Rescue',
          level: 'Verified',
          matric_number: matricNumber,
          matric_normalized: matricNormalized,
          whatsapp_number: '0000000000',
          contestant_id: resolvedContestantId,
          contestant_name: resolvedContestantName,
          checked_in: true,
          checked_in_at: nowIso,
        })
        .select(PUBLIC_TICKET_COLUMNS)
        .single();

      if (!insertError && created) {
        return NextResponse.json(
          { status: 'checked_in', ticket: created, rescued: true },
          { status: 200 }
        );
      }

      if (insertError?.code === '23505') {
        const { data: existingByTicket } = await supabase
          .from('fessa_registrations')
          .select(PUBLIC_TICKET_COLUMNS)
          .eq('ticket_id', codeUpper)
          .maybeSingle();

        if (existingByTicket) {
          return NextResponse.json(
            { status: 'already_used', ticket: existingByTicket },
            { status: 200 }
          );
        }

        const { data: existingByMatric } = await supabase
          .from('fessa_registrations')
          .select(PUBLIC_TICKET_COLUMNS)
          .eq('matric_normalized', matricNormalized)
          .maybeSingle();

        if (existingByMatric) {
          if (existingByMatric.checked_in) {
            return NextResponse.json(
              { status: 'already_used', ticket: existingByMatric },
              { status: 200 }
            );
          }

          const { data: updatedByMatric } = await supabase
            .from('fessa_registrations')
            .update({ checked_in: true, checked_in_at: nowIso })
            .eq('matric_normalized', matricNormalized)
            .eq('checked_in', false)
            .select(PUBLIC_TICKET_COLUMNS)
            .maybeSingle();

          if (updatedByMatric) {
            return NextResponse.json(
              { status: 'checked_in', ticket: updatedByMatric },
              { status: 200 }
            );
          }
        }
      }

      return NextResponse.json(
        { error: 'Could not admit and lock pre-reset pass.' },
        { status: 500 }
      );
    }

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

    return NextResponse.json(
      {
        status: 'not_found',
        code: codeUpper,
        canRescue: isValidTicketIdFormat(codeUpper),
      },
      { status: 200 }
    );
  } catch (err) {
    if (err instanceof MissingServerConfigError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 503 });
    }
    return NextResponse.json({ error: 'Unexpected error during check-in.' }, { status: 500 });
  }
}
