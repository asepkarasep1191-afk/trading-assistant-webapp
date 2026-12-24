-- Reference schema inferred from the backend code.
-- The production Supabase project already has these tables; run this file
-- only on a fresh project or to compare column names.
-- Review it before running on existing data.

create extension if not exists "pgcrypto";

create table if not exists public.instruments (
  id uuid primary key default gen_random_uuid(),
  symbol text not null unique,
  name text not null,
  asset_class text not null,
  quote_currency text not null,
  contract_size numeric,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.market_data (
  id uuid primary key default gen_random_uuid(),
  instrument_id uuid not null references public.instruments (id) on delete cascade,
  timeframe text not null check (timeframe in ('M5', 'M15', 'H1', 'H4')),
  candle_time timestamptz not null,
  open numeric not null,
  high numeric not null,
  low numeric not null,
  close numeric not null,
  source text not null default 'twelvedata',
  data_status text not null default 'validated',
  created_at timestamptz not null default now(),
  unique (instrument_id, timeframe, candle_time)
);

create index if not exists market_data_lookup_idx
  on public.market_data (instrument_id, timeframe, candle_time desc);

-- The backend reads and writes with the service-role key, which bypasses RLS.
-- Enable RLS so public client keys cannot read or change these tables directly.
alter table public.instruments enable row level security;
alter table public.market_data enable row level security;
