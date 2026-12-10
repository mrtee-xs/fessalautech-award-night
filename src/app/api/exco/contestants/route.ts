import { NextRequest, NextResponse } from 'next/server';
import { isExcoAuthenticated } from '@/lib/excoAuth';
import { getSupabaseAdminClient, MissingServerConfigError } from '@/lib/supabase/server';

export async function POST(request: NextRequest) {
  if (!(await isExcoAuthenticated())) {
    return NextResponse.json({ error: 'Exco authentication required.' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const input = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const name = typeof input.name === 'string' ? input.name.trim().replace(/\s+/g, ' ') : '';
  const category =
    typeof input.category === 'string' ? input.category.trim().replace(/\s+/g, ' ') : '';

  if (name.length < 2 || name.length > 120) {
    return NextResponse.json(
      { error: 'Contestant name must be 2–120 characters.' },
      { status: 400 }
    );
  }

  if (category.length > 80) {
    return NextResponse.json(
      { error: 'Category must be 80 characters or fewer.' },
      { status: 400 }
    );
  }

  try {
    const supabase = getSupabaseAdminClient();

    const { data: maxSortRow } = await supabase
      .from('fessa_contestants')
      .select('sort_order')
      .order('sort_order', { ascending: false })
      .limit(1)
      .maybeSingle();

    const nextSortOrder = (maxSortRow?.sort_order ?? 0) + 1;

    const { data: contestant, error } = await supabase
      .from('fessa_contestants')
      .insert({
        name,
        category,
        is_active: true,
        sort_order: nextSortOrder,
      })
      .select('id, name, category, is_active, sort_order')
      .single();

    if (error) {
      if (error.code === '23505') {
        return NextResponse.json(
          { error: 'A contestant with that name already exists.' },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: 'Failed to add contestant.' }, { status: 500 });
    }

    return NextResponse.json({ contestant }, { status: 201 });
  } catch (err) {
    if (err instanceof MissingServerConfigError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 503 });
    }
    return NextResponse.json({ error: 'Unexpected error adding contestant.' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!(await isExcoAuthenticated())) {
    return NextResponse.json({ error: 'Exco authentication required.' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const input = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const id = Number(input.id);

  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: 'Valid contestant ID is required.' }, { status: 400 });
  }

  const updates: Record<string, unknown> = {};

  if (typeof input.name === 'string') {
    const cleanName = input.name.trim().replace(/\s+/g, ' ');
    if (cleanName.length < 2 || cleanName.length > 120) {
      return NextResponse.json(
        { error: 'Contestant name must be 2–120 characters.' },
        { status: 400 }
      );
    }
    updates.name = cleanName;
  }

  if (typeof input.category === 'string') {
    const cleanCat = input.category.trim().replace(/\s+/g, ' ');
    if (cleanCat.length > 80) {
      return NextResponse.json(
        { error: 'Category must be 80 characters or fewer.' },
        { status: 400 }
      );
    }
    updates.category = cleanCat;
  }

  if (typeof input.is_active === 'boolean') {
    updates.is_active = input.is_active;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: 'No updates supplied.' }, { status: 400 });
  }

  try {
    const supabase = getSupabaseAdminClient();

    const { data: contestant, error } = await supabase
      .from('fessa_contestants')
      .update(updates)
      .eq('id', id)
      .select('id, name, category, is_active, sort_order')
      .maybeSingle();

    if (error) {
      if (error.code === '23505') {
        return NextResponse.json(
          { error: 'Another contestant already has that name.' },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: 'Failed to update contestant.' }, { status: 500 });
    }

    if (!contestant) {
      return NextResponse.json({ error: 'Contestant not found.' }, { status: 404 });
    }

    if (typeof updates.name === 'string') {
      await supabase
        .from('fessa_registrations')
        .update({ contestant_name: updates.name })
        .eq('contestant_id', id);
    }

    return NextResponse.json({ contestant }, { status: 200 });
  } catch (err) {
    if (err instanceof MissingServerConfigError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 503 });
    }
    return NextResponse.json({ error: 'Unexpected error updating contestant.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!(await isExcoAuthenticated())) {
    return NextResponse.json({ error: 'Exco authentication required.' }, { status: 401 });
  }

  const rawId = request.nextUrl.searchParams.get('id');
  const id = Number(rawId);

  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: 'Valid contestant ID is required.' }, { status: 400 });
  }

  try {
    const supabase = getSupabaseAdminClient();
    const { error } = await supabase.from('fessa_contestants').delete().eq('id', id);

    if (error) {
      return NextResponse.json({ error: 'Failed to delete contestant.' }, { status: 500 });
    }

    return NextResponse.json({ deleted: true, id }, { status: 200 });
  } catch (err) {
    if (err instanceof MissingServerConfigError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 503 });
    }
    return NextResponse.json({ error: 'Unexpected error deleting contestant.' }, { status: 500 });
  }
}
