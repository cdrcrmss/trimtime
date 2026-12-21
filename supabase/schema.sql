-- TrimTime database schema for Supabase (PostgreSQL).
-- Run this once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
-- If you ran an older version, run supabase/reset.sql first.
-- The app reads and writes these tables only from the server (API routes) with the
-- service role key, so Row Level Security is on with no public policies.

create extension if not exists btree_gist;

create table if not exists branches (
  id text primary key,
  name text not null,
  address text not null default '',
  phone text not null default '',
  active boolean not null default true
);

create table if not exists services (
  id text primary key,
  name text not null,
  duration_min int not null check (duration_min > 0),
  price int not null check (price >= 0),           -- pesos
  active boolean not null default true
);

create table if not exists barbers (
  id text primary key,
  branch_id text not null references branches(id),
  name text not null,
  specialty text not null default '',
  working_hours jsonb not null,                    -- {"0": null, "1": {"start": "10:00", "end": "19:00"}, ...}
  active boolean not null default true
);

create table if not exists time_off (
  id text primary key,
  date date not null,
  barber_id text references barbers(id) on delete cascade,  -- set: that barber only
  branch_id text references branches(id) on delete cascade, -- set (barber null): whole branch closed
  reason text not null default ''
);

create table if not exists customers (
  id text primary key,
  code text not null,                              -- participant-style code, e.g. C01
  name text not null,
  phone text unique,                               -- null allowed for walk-ins
  channel text not null check (channel in ('sms', 'messenger')),
  language text not null default 'en' check (language in ('en', 'tl', 'ilo')),
  notes text not null default '',
  consent_at timestamptz,                          -- Data Privacy Act consent
  rewards_redeemed int not null default 0,
  created_at timestamptz not null
);

create table if not exists appointments (
  id text primary key,
  branch_id text not null references branches(id),
  customer_id text not null references customers(id) on delete cascade,
  barber_id text not null references barbers(id),
  service_id text not null references services(id),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null check (status in ('booked', 'confirmed', 'cancelled', 'completed', 'no_show')),
  source text not null check (source in ('online', 'waitlist', 'walk_in', 'phone')),
  manage_token text not null unique,
  deposit_status text not null default 'none' check (deposit_status in ('none', 'pending', 'paid', 'applied', 'forfeited')),
  deposit_amount int not null default 0,
  confirmed_at timestamptz,
  reminder_first_at timestamptz,
  reminder_second_at timestamptz,
  created_at timestamptz not null,
  -- A barber can never be double-booked: the database rejects overlapping active appointments.
  constraint no_double_booking exclude using gist (
    barber_id with =,
    tstzrange(starts_at, ends_at) with &&
  ) where (status in ('booked', 'confirmed'))
);

create table if not exists waitlist (
  id text primary key,
  branch_id text not null references branches(id),
  customer_id text not null references customers(id) on delete cascade,
  service_id text not null references services(id),
  barber_id text references barbers(id),           -- null = any barber at the branch
  date date not null,
  status text not null check (status in ('waiting', 'filled', 'removed')),
  created_at timestamptz not null
);

create table if not exists offers (
  id text primary key,
  waitlist_id text not null references waitlist(id) on delete cascade,
  customer_id text not null references customers(id) on delete cascade,
  barber_id text not null references barbers(id),
  service_id text not null references services(id),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null check (status in ('pending', 'accepted', 'taken', 'declined', 'expired')),
  expires_at timestamptz not null,
  created_at timestamptz not null
);

create table if not exists messages (
  id text primary key,
  customer_id text not null references customers(id) on delete cascade,
  appointment_id text,
  direction text not null check (direction in ('out', 'in')),
  channel text not null check (channel in ('sms', 'messenger')),
  kind text not null,
  body text not null,
  status text not null check (status in ('sent', 'failed', 'received')),
  error text,
  segments int not null default 0,
  cost numeric(10, 2) not null default 0,
  created_at timestamptz not null
);

create table if not exists users (
  id text primary key,
  name text not null,
  email text not null unique,
  password_hash text not null,                     -- scrypt, never the plain password
  role text not null check (role in ('owner', 'staff')),
  branch_id text references branches(id),
  active boolean not null default true,
  created_at timestamptz not null
);

create table if not exists invoices (
  id text primary key,
  period text not null,
  plan text not null,
  amount int not null,
  status text not null check (status in ('unpaid', 'paid')),
  paid_via text check (paid_via in ('gcash', 'maya')),
  paid_at timestamptz,
  created_at timestamptz not null
);

-- Key/value settings: shop settings (JSON) and the demo clock offset.
create table if not exists settings (
  id text primary key,
  value text not null
);

alter table branches enable row level security;
alter table services enable row level security;
alter table barbers enable row level security;
alter table time_off enable row level security;
alter table customers enable row level security;
alter table appointments enable row level security;
alter table waitlist enable row level security;
alter table offers enable row level security;
alter table messages enable row level security;
alter table users enable row level security;
alter table invoices enable row level security;
alter table settings enable row level security;

-- Let the server key (service_role) use these tables. Newer Supabase projects don't do this
-- automatically for tables created in the SQL Editor. The public keys (anon, authenticated)
-- get nothing, so customer data stays private.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
