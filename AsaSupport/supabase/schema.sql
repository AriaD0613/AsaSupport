-- اسکریپت ساخت دیتابیس AsaSupport در Supabase (پلن کاملاً رایگان)
-- این فایل را در بخش SQL Editor پنل Supabase اجرا کنید.

create table if not exists public.app_settings (
  id int primary key default 1 check (id = 1),
  admin_password_hash text not null,
  active_start_date date not null default current_date,
  active_end_date date not null default (current_date + interval '30 days')::date,
  active_start_jalali text not null default '1405/09/01',
  active_end_jalali text not null default '1405/09/30',
  updated_at timestamptz not null default now()
);

create table if not exists public.agents (
  id uuid primary key default gen_random_uuid(),
  display_name text not null,
  username text unique not null,
  password_hash text not null,
  is_night_shift boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references public.agents(id) on delete cascade,
  category text not null check (category in (
    'goftino',
    'call_success',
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
  )),
  payload jsonb not null default '{}'::jsonb,
  numeric_value numeric not null default 1,
  tehran_date date not null,
  jalali_date text not null,
  tehran_time text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.score_adjustments (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references public.agents(id) on delete cascade,
  points numeric not null,
  reason text not null default '',
  tehran_date date not null,
  jalali_date text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_activities_agent_date on public.activities(agent_id, tehran_date desc);
create index if not exists idx_activities_date on public.activities(tehran_date desc);
create index if not exists idx_adjustments_agent_date on public.score_adjustments(agent_id, tehran_date desc);

-- فعال‌سازی RLS برای بستن دسترسی مستقیم عمومی به جداول (همه درخواست‌ها از طریق API امن سرور انجام می‌شود)
alter table public.app_settings enable row level security;
alter table public.agents enable row level security;
alter table public.activities enable row level security;
alter table public.score_adjustments enable row level security;
