import { NextResponse, connection } from 'next/server';
import { DIRECT_INVITE_LABEL } from '@/config/event';
import { isExcoAuthenticated } from '@/lib/excoAuth';
import { getSupabaseAdminClient, MissingServerConfigError } from '@/lib/supabase/server';
import type { AdminRegistration, Contestant, ContestantStat } from '@/types/ticket';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };

export async function GET() {
  await connection();

  const authenticated = await isExcoAuthenticated();
  if (!authenticated) {
    return NextResponse.json(
      { error: 'Exco authentication required.' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const supabase = getSupabaseAdminClient();

    const [contestantsRes, registrationsRes] = await Promise.all([
      supabase
        .from('fessa_contestants')
        .select('id, name, category, is_active, sort_order')
        .order('sort_order', { ascending: true })
        .order('name', { ascending: true }),
      supabase
        .from('fessa_registrations')
        .select(
          'id, ticket_id, full_name, department, level, matric_number, whatsapp_number, contestant_id, contestant_name, checked_in, checked_in_at, created_at'
        )
        .order('created_at', { ascending: false }),
    ]);

    if (contestantsRes.error || registrationsRes.error) {
      return NextResponse.json(
        { error: 'Failed to load admin analytics.' },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    const contestants = (contestantsRes.data ?? []) as Contestant[];
    const registrations = (registrationsRes.data ?? []) as AdminRegistration[];

    const totalRegistered = registrations.length;
    const totalCheckedIn = registrations.filter((row) => row.checked_in).length;
    const remaining = Math.max(0, totalRegistered - totalCheckedIn);
    const checkInRate =
      totalRegistered > 0 ? Math.round((totalCheckedIn / totalRegistered) * 100) : 0;

    const statsMap = new Map<string, ContestantStat>();

    for (const c of contestants) {
      statsMap.set(`id:${c.id}`, {
        key: `id:${c.id}`,
        contestantId: c.id,
        name: c.name,
        category: c.category,
        isActive: c.is_active,
        registered: 0,
        checkedIn: 0,
      });
    }

    statsMap.set('direct', {
      key: 'direct',
      contestantId: null,
      name: DIRECT_INVITE_LABEL,
      category: 'Open Registration',
      isActive: true,
      registered: 0,
      checkedIn: 0,
    });

    for (const reg of registrations) {
      const mapKey =
        reg.contestant_id !== null && statsMap.has(`id:${reg.contestant_id}`)
          ? `id:${reg.contestant_id}`
          : reg.contestant_name === DIRECT_INVITE_LABEL || reg.contestant_id === null
            ? reg.contestant_name === DIRECT_INVITE_LABEL
              ? 'direct'
              : `legacy:${reg.contestant_name}`
            : `legacy:${reg.contestant_name}`;

      if (!statsMap.has(mapKey)) {
        statsMap.set(mapKey, {
          key: mapKey,
          contestantId: reg.contestant_id,
          name: reg.contestant_name || DIRECT_INVITE_LABEL,
          category: 'Archived',
          isActive: false,
          registered: 0,
          checkedIn: 0,
        });
      }

      const bucket = statsMap.get(mapKey)!;
      bucket.registered += 1;
      if (reg.checked_in) {
        bucket.checkedIn += 1;
      }
    }

    const byContestant = Array.from(statsMap.values()).sort((a, b) => {
      if (b.registered !== a.registered) return b.registered - a.registered;
      if (a.key === 'direct') return 1;
      if (b.key === 'direct') return -1;
      return a.name.localeCompare(b.name);
    });

    return NextResponse.json(
      {
        totalRegistered,
        totalCheckedIn,
        remaining,
        checkInRate,
        byContestant,
        contestants,
        registrations,
      },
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
      { error: 'Unexpected error loading admin dashboard.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
