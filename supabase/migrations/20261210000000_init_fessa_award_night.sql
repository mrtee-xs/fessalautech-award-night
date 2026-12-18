-- FESSA LAUTECH Award Night & After Party (19 Dec 2026)
-- Isolated tables (`fessa_contestants`, `fessa_registrations`) with strict RLS & least privilege

create table if not exists public.fessa_contestants (
  id bigint generated always as identity primary key,
  name text not null check (char_length(btrim(name)) between 2 and 120),
  category text not null default '' check (char_length(category) <= 80),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create unique index if not exists fessa_contestants_name_lower_uidx
  on public.fessa_contestants (lower(btrim(name)));

create index if not exists fessa_contestants_active_sort_idx
  on public.fessa_contestants (is_active, sort_order, name);

create table if not exists public.fessa_registrations (
  id bigint generated always as identity primary key,
  ticket_id text not null,
  full_name text not null check (char_length(btrim(full_name)) between 2 and 120),
  department text not null check (char_length(btrim(department)) between 2 and 120),
  level text not null check (char_length(btrim(level)) between 1 and 40),
  matric_number text not null check (char_length(btrim(matric_number)) between 3 and 40),
  matric_normalized text not null check (char_length(matric_normalized) between 3 and 40),
  whatsapp_number text not null check (char_length(btrim(whatsapp_number)) between 7 and 25),
  contestant_id bigint references public.fessa_contestants(id) on delete set null,
  contestant_name text not null default 'None / General Invite',
  checked_in boolean not null default false,
  checked_in_at timestamptz,
  created_at timestamptz not null default now(),
  constraint fessa_registrations_ticket_id_unique unique (ticket_id),
  constraint fessa_registrations_matric_normalized_unique unique (matric_normalized),
  constraint fessa_registrations_checked_in_consistency check (
    (checked_in = false and checked_in_at is null)
    or (checked_in = true and checked_in_at is not null)
  )
);

create index if not exists fessa_registrations_contestant_id_idx
  on public.fessa_registrations (contestant_id);

create index if not exists fessa_registrations_checked_in_true_idx
  on public.fessa_registrations (checked_in_at desc)
  where checked_in = true;

create index if not exists fessa_registrations_created_at_idx
  on public.fessa_registrations (created_at desc);

alter table public.fessa_contestants enable row level security;
alter table public.fessa_registrations enable row level security;

revoke all on public.fessa_contestants from public, anon, authenticated;
revoke all on public.fessa_registrations from public, anon, authenticated;

grant select on public.fessa_contestants to anon, authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'fessa_contestants'
      and policyname = 'fessa_public_read_active_contestants'
  ) then
    create policy "fessa_public_read_active_contestants"
      on public.fessa_contestants
      for select
      to anon, authenticated
      using (is_active = true);
  end if;
end $$;

insert into public.fessa_contestants (name, category, sort_order)
values
  ('Adunoye Emmanuel', 'Mr. FESSA', 1),
  ('Oladapo Boluwatife', 'Mr. FESSA', 2),
  ('Alao Fredrick', 'Mr. FESSA', 3),
  ('Ajibose Samuel Ayomitide', 'Mr. FESSA', 4),
  ('Owolabi obaloluwa', 'Mr. FESSA', 5),
  ('Akinleye Titilayo', 'Miss FESSA', 6),
  ('Badmus Bisola', 'Miss FESSA', 7),
  ('Olugbodi precious', 'Miss FESSA', 8),
  ('Hassan Hikmat', 'Miss FESSA', 9),
  ('Edem Joy', 'Miss FESSA', 10)
on conflict ((lower(btrim(name)))) do update
set
  category = excluded.category,
  sort_order = excluded.sort_order,
  is_active = true;
