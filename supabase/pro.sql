begin;
-- Customer records must be released before account deletion to prevent orphan subscriptions.
create table if not exists public.sf_customers(
 owner_id uuid primary key references auth.users(id) on delete restrict,
 customer text unique not null, pending_until timestamptz);
create table if not exists public.sf_backups(
 owner_id uuid references auth.users(id) on delete cascade,
 slot integer check(slot between 1 and 5), saved timestamptz default now(),
 label text not null check(length(label)<=160), payload text not null check(octet_length(payload)<=3000000),
 primary key(owner_id,slot));
alter table public.sf_customers enable row level security;
alter table public.sf_backups enable row level security;
revoke all on public.sf_customers,public.sf_backups from public,anon,authenticated;
grant all on public.sf_customers,public.sf_backups to service_role;

-- Separate production records from Stripe test customers and backups.
create table if not exists public.sf_live_customers(
 owner_id uuid primary key references auth.users(id) on delete restrict,
 customer text unique not null, pending_until timestamptz);
create table if not exists public.sf_live_backups(
 owner_id uuid references auth.users(id) on delete cascade,
 slot integer check(slot between 1 and 5), saved timestamptz default now(),
 label text not null check(length(label)<=160), payload text not null check(octet_length(payload)<=3000000),
 primary key(owner_id,slot));
alter table public.sf_live_customers enable row level security;
alter table public.sf_live_backups enable row level security;
revoke all on public.sf_live_customers,public.sf_live_backups from public,anon,authenticated;
grant all on public.sf_live_customers,public.sf_live_backups to service_role;
commit;
