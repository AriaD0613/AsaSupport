-- اسکریپت آپدیت دیتابیس فعلی به نسخه 4 (کاملاً ایمن، بدون پاک شدن هیچ اطلاعات قبلی)
-- در پنل Supabase وارد SQL Editor شوید و این کد را Run کنید.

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

alter table public.activities
  add column if not exists has_image boolean not null default false;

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
  add column if not exists details_note text not null default '',
  add column if not exists is_called boolean not null default false,
  add column if not exists call_category text,
  add column if not exists call_topic text,
  add column if not exists call_duration text,
  add column if not exists has_image boolean not null default false,
  add column if not exists activity_id uuid references public.activities(id) on delete set null;

create table if not exists public.attachments (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('activity', 'call_list')),
  entity_id uuid not null,
  data_url text not null,
  created_at timestamptz not null default now(),
  unique (entity_type, entity_id)
);

create index if not exists idx_call_lists_date on public.call_list_entries(tehran_date desc);
create index if not exists idx_call_lists_agent_date on public.call_list_entries(agent_id, tehran_date desc);
create index if not exists idx_attachments_entity on public.attachments(entity_type, entity_id);

alter table public.call_list_entries enable row level security;
alter table public.attachments enable row level security;

grant usage on schema public to anon, authenticated, service_role;

grant all privileges on table
  public.app_settings,
  public.agents,
  public.activities,
  public.score_adjustments,
  public.call_list_entries,
  public.attachments
to service_role;

grant all privileges on all sequences in schema public to service_role;
