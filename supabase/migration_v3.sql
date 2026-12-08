-- اسکریپت آپدیت دیتابیس فعلی به نسخه 3 (کاملاً ایمن، بدون پاک شدن هیچ دیتای قبلی)
-- در Supabase وارد SQL Editor شوید و این کد را Run کنید.

alter table public.activities drop constraint if exists activities_category_check;

alter table public.activities add constraint activities_category_check check (
  category in (
    'goftino',
    'call_success',
    'call_followup',
    'call_failed',
    'capital',
    'kyc',
    'ticket',
    'account_check',
    'hash_check',
    'withdraw_hash',
    'account_charge',
    'portfolio',
    'asashield',
    'misc'
  )
);

create table if not exists public.call_list_entries (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references public.agents(id) on delete cascade,
  customer_name text not null,
  phone_number text not null,
  plan_note text not null,
  tehran_date date not null,
  jalali_date text not null,
  tehran_time text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.call_list_entries
  add column if not exists is_called boolean not null default false,
  add column if not exists call_category text,
  add column if not exists call_topic text,
  add column if not exists call_duration text,
  add column if not exists activity_id uuid references public.activities(id) on delete set null;

create index if not exists idx_call_lists_date on public.call_list_entries(tehran_date desc);
create index if not exists idx_call_lists_agent_date on public.call_list_entries(agent_id, tehran_date desc);

alter table public.call_list_entries enable row level security;

grant usage on schema public to anon, authenticated, service_role;

grant all privileges on table
  public.app_settings,
  public.agents,
  public.activities,
  public.score_adjustments,
  public.call_list_entries
to service_role;

grant all privileges on all sequences in schema public to service_role;
