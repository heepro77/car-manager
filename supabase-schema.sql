-- 차량 관리 앱 (heepro77/car-manager) — Supabase 스키마
-- 인력관리 앱과 같은 프로젝트(jcwqckpeermclndcerqq)에 cm_ 접두사로 만듭니다.
-- Supabase 대시보드 SQL Editor에 붙여넣어도 되고, 아래 스크립트가 자동 실행합니다.

create table if not exists public.cm_vehicles (
  id text primary key,
  plate text not null default '',
  model text not null default '',
  category text not null default 'passenger',
  status text not null default 'owned',
  insurance_company text default '',
  insurance_expiry date,
  inspection_valid_to date,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists cm_vehicles_status_idx on public.cm_vehicles (status);
create index if not exists cm_vehicles_plate_idx on public.cm_vehicles (plate);

create table if not exists public.cm_records (
  id text primary key,
  vehicle_id text not null default '',
  type text not null default 'other',
  date date,
  cost numeric,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists cm_records_vehicle_idx on public.cm_records (vehicle_id);
create index if not exists cm_records_date_idx on public.cm_records (date);

create table if not exists public.cm_deals (
  id text primary key,
  customer text default '',
  "date" date,
  kind text default 'buy',
  plate text default '',
  buy numeric,
  sell numeric,
  profit numeric,
  deleted boolean default false,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists cm_deals_date_idx on public.cm_deals ("date");

create table if not exists public.cm_quotes (
  id text primary key,
  kind text default 'buy',
  customer text default '',
  vehicle text default '',
  total numeric,
  "date" date,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 접근 권한: 공개 페이지에서 publishable(anon) 키로 읽고 쓰기 (인력관리 앱과 같은 방식)
alter table public.cm_vehicles enable row level security;
alter table public.cm_records  enable row level security;
alter table public.cm_deals    enable row level security;
alter table public.cm_quotes   enable row level security;

drop policy if exists cm_anon_all on public.cm_vehicles;
create policy cm_anon_all on public.cm_vehicles for all to anon, authenticated using (true) with check (true);
drop policy if exists cm_anon_all on public.cm_records;
create policy cm_anon_all on public.cm_records  for all to anon, authenticated using (true) with check (true);
drop policy if exists cm_anon_all on public.cm_deals;
create policy cm_anon_all on public.cm_deals    for all to anon, authenticated using (true) with check (true);
drop policy if exists cm_anon_all on public.cm_quotes;
create policy cm_anon_all on public.cm_quotes   for all to anon, authenticated using (true) with check (true);

grant select, insert, update, delete on public.cm_vehicles to anon, authenticated;
grant select, insert, update, delete on public.cm_records  to anon, authenticated;
grant select, insert, update, delete on public.cm_deals    to anon, authenticated;
grant select, insert, update, delete on public.cm_quotes   to anon, authenticated;

-- 실시간 반영(선택): 테이블을 supabase_realtime publication 에 등록
do $$
declare t text;
begin
  foreach t in array array['cm_vehicles','cm_records','cm_deals','cm_quotes'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
