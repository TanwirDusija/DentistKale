-- Dentist Kale database schema. Run in Supabase SQL Editor as project owner.
create extension if not exists pgcrypto;
create extension if not exists btree_gist;

create table if not exists public.doctors (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  specialty text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) > 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  patient_name text not null check (length(trim(patient_name)) > 0),
  gender text not null check (gender in ('Male','Female','Other')),
  phone text not null check (phone ~ '^91[0-9]{10}$'),
  doctor_id uuid not null references public.doctors(id),
  room_id uuid not null references public.rooms(id),
  appointment_date date not null,
  start_time time not null,
  end_time time not null,
  status text not null default 'Pending' check (status in ('Pending','Confirmed','Completed','Cancelled')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint appointment_time_valid check (end_time > start_time)
);

-- Prevent overlapping active appointments for the same doctor or room.
-- Cancelled appointments do not block a slot.
alter table public.appointments drop constraint if exists appointments_no_doctor_overlap;
alter table public.appointments add constraint appointments_no_doctor_overlap
  exclude using gist (doctor_id with =, appointment_date with =, tsrange((appointment_date + start_time)::timestamp, (appointment_date + end_time)::timestamp, '[)') with &&)
  where (status <> 'Cancelled');
alter table public.appointments drop constraint if exists appointments_no_room_overlap;
alter table public.appointments add constraint appointments_no_room_overlap
  exclude using gist (room_id with =, appointment_date with =, tsrange((appointment_date + start_time)::timestamp, (appointment_date + end_time)::timestamp, '[)') with &&)
  where (status <> 'Cancelled');

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;
drop trigger if exists appointments_updated_at on public.appointments;
create trigger appointments_updated_at before update on public.appointments
for each row execute function public.set_updated_at();

alter table public.doctors enable row level security;
alter table public.rooms enable row level security;
alter table public.appointments enable row level security;

-- Authenticated clinic users can access clinic records. Restrict account creation
-- to trusted clinic staff in Supabase Auth; do not enable public sign-ups.
drop policy if exists "authenticated users manage doctors" on public.doctors;
create policy "authenticated users manage doctors" on public.doctors for all to authenticated using (true) with check (true);
drop policy if exists "authenticated users manage rooms" on public.rooms;
create policy "authenticated users manage rooms" on public.rooms for all to authenticated using (true) with check (true);
drop policy if exists "authenticated users manage appointments" on public.appointments;
create policy "authenticated users manage appointments" on public.appointments for all to authenticated using (true) with check (true);

-- Optional starter records. Remove or edit these if your clinic uses different names.
insert into public.doctors (name, specialty) values ('Dr. Chintamani Kale', 'Orthodontics')
on conflict do nothing;
insert into public.rooms (name) values ('Room 1'), ('Room 2') on conflict (name) do nothing;
