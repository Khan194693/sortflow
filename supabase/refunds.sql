begin;
alter table public.sf_customers add column if not exists refund_requested_at timestamptz;
alter table public.sf_live_customers add column if not exists refund_requested_at timestamptz;
commit;
