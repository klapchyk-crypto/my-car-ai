-- ============================================================================
-- MY CAR AI — PRODUCTION SUPABASE POSTGRESQL SCHEMA, TRIGGERS, INDEXES,
-- ROW LEVEL SECURITY (RLS), AND PRIVATE STORAGE POLICIES
-- ============================================================================
-- Unified Roles: 'owner' (driver / vehicle owner), 'partner' (verified garage),
--                'admin' (platform administrator)
-- Safe to run in Supabase SQL Editor (idempotent where supported).
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. UTILITY TRIGGERS (updated_at)
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 2. TABLES
-- ----------------------------------------------------------------------------

-- 2.1 Profiles & RBAC (linked 1:1 to auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  phone text,
  city text not null default 'Київ',
  country text not null default 'UA',
  language text not null default 'uk' check (language in ('uk', 'ru', 'de', 'en')),
  role text not null default 'owner' check (role in ('owner', 'partner', 'admin')),
  subscription_plan text not null default 'free' check (subscription_plan in ('free', 'premium', 'business')),
  gdpr_consent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2.2 Vehicles (My Garage / Digital Vehicle Passport)
create table if not exists public.vehicles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  make text not null,
  model text not null,
  year int not null check (year >= 1950 and year <= 2035),
  trim text not null default '',
  engine_type text not null default '',
  engine_volume text not null default '',
  power_hp int not null default 0 check (power_hp >= 0),
  fuel_type text not null default 'Petrol',
  transmission text not null default 'Automatic',
  mileage_km int not null default 0 check (mileage_km >= 0),
  vin text,
  license_plate text,
  photo_path text,
  photo_url text,
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2.3 Service Centers (Verified Partner Garages & Directory)
create table if not exists public.service_centers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete set null,
  name text not null,
  city text not null,
  region_label text,
  address text not null,
  phone text,
  email text,
  specializations text[] not null default '{}',
  brands text[] not null default '{}',
  channels text[] not null default '{"portal","manual_phone"}',
  latitude double precision,
  longitude double precision,
  partnership_status text not null default 'pending_approval' check (
    partnership_status in ('verified_partner', 'pending_approval', 'directory', 'suspended')
  ),
  rating_source text,
  verified_rating numeric(2,1) check (verified_rating is null or (verified_rating >= 0 and verified_rating <= 5)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2.4 Partner Onboarding Applications (Requires Admin Approval)
create table if not exists public.partner_applications (
  id uuid primary key default gen_random_uuid(),
  applicant_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  city text not null,
  address text not null,
  phone text not null,
  email text not null,
  specializations text[] not null default '{}',
  brands text[] not null default '{}',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2.5 AI Repair Dispatcher Requests
create table if not exists public.dispatch_requests (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  symptom_summary text not null,
  ai_structured_brief jsonb,
  location_city text not null,
  preferred_time text not null default '',
  media_paths text[] not null default '{}',
  current_step text not null default 'intake' check (
    current_step in ('intake', 'analysis', 'matching', 'outreach', 'quotes', 'approval', 'tracking')
  ),
  matched_service_ids uuid[] not null default '{}',
  outreach_logs jsonb not null default '[]'::jsonb,
  owner_outreach_approved boolean not null default false,
  owner_booking_approved boolean not null default false,
  selected_quote_id uuid,
  repair_stage text check (
    repair_stage is null or repair_stage in ('scheduled', 'diagnostics', 'awaiting_extra_approval', 'in_progress', 'ready')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2.6 Repair Quotes (Offers from Service Centers)
create table if not exists public.repair_quotes (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.dispatch_requests(id) on delete cascade,
  service_center_id uuid references public.service_centers(id) on delete set null,
  partner_owner_id uuid references public.profiles(id) on delete set null,
  service_name text not null,
  address text not null,
  contact_phone text not null default '',
  specialization text not null default '',
  diagnostics_cost numeric(12,2) not null default 0 check (diagnostics_cost >= 0),
  estimated_repair_cost numeric(12,2) not null default 0 check (estimated_repair_cost >= 0),
  parts_cost numeric(12,2) not null default 0 check (parts_cost >= 0),
  labor_cost numeric(12,2) not null default 0 check (labor_cost >= 0),
  currency text not null default 'UAH' check (currency in ('UAH', 'EUR')),
  eta_days text not null,
  warranty text not null,
  parts_type text not null default '',
  conditions text not null default '',
  source_channel text not null default 'Garage Partner Portal',
  received_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Add FK from dispatch_requests.selected_quote_id -> repair_quotes(id)
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'dispatch_requests_selected_quote_fkey'
  ) then
    alter table public.dispatch_requests
      add constraint dispatch_requests_selected_quote_fkey
      foreign key (selected_quote_id) references public.repair_quotes(id) on delete set null;
  end if;
end $$;

-- 2.7 Confirmed Bookings (Strictly requires explicit owner confirmation)
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.dispatch_requests(id) on delete cascade,
  quote_id uuid not null references public.repair_quotes(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  service_center_id uuid references public.service_centers(id) on delete set null,
  scheduled_window text not null,
  status text not null default 'confirmed' check (
    status in ('confirmed', 'in_diagnostics', 'in_repair', 'ready_for_pickup', 'completed', 'cancelled')
  ),
  owner_confirmed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2.8 Additional Repair Estimates (Strictly requires separate owner approval)
create table if not exists public.extra_estimates (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.dispatch_requests(id) on delete cascade,
  booking_id uuid references public.bookings(id) on delete set null,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  service_center_id uuid references public.service_centers(id) on delete set null,
  title text not null,
  additional_cost numeric(12,2) not null check (additional_cost >= 0),
  currency text not null default 'UAH' check (currency in ('UAH', 'EUR')),
  reason text not null,
  status text not null default 'pending_owner' check (status in ('pending_owner', 'approved', 'declined')),
  owner_decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2.9 Maintenance & Repair Expense Records
create table if not exists public.maintenance_records (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  record_type text not null check (record_type in ('scheduled_reminder', 'completed_repair', 'expense')),
  category text not null,
  title text not null,
  service_center_name text,
  status text not null default 'upcoming' check (status in ('upcoming', 'due_soon', 'overdue', 'completed')),
  performed_at date,
  due_date date,
  due_mileage_km int check (due_mileage_km is null or due_mileage_km >= 0),
  cost_amount numeric(12,2) not null default 0 check (cost_amount >= 0),
  currency text not null default 'UAH',
  parts_summary text,
  warranty_info text,
  notes text,
  recommendation_source text not null default 'owner_logged' check (
    recommendation_source in ('oem_schedule', 'ai_estimate', 'owner_logged')
  ),
  document_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2.10 Protected Vehicle Documents Vault
create table if not exists public.vehicle_documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  vehicle_id uuid references public.vehicles(id) on delete set null,
  category text not null check (
    category in ('registration', 'insurance', 'technical', 'invoice', 'receipt', 'service_history', 'warranty')
  ),
  title text not null,
  file_name text not null,
  file_path text not null,
  mime_type text,
  file_size_label text not null default '',
  expires_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2.11 AI Conversations
create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  vehicle_id uuid references public.vehicles(id) on delete set null,
  title text not null,
  messages jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2.12 User Notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('quote', 'repair_status', 'extra_estimate', 'maintenance', 'document', 'booking')),
  title text not null,
  body text not null,
  target_view text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- 2.13 Server AI Logs (Admin Read Only; written via service_role)
create table if not exists public.ai_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  actor_email text not null,
  endpoint text not null,
  model text not null,
  status text not null check (status in ('ok', 'error')),
  latency_ms int not null default 0,
  summary text not null default '',
  created_at timestamptz not null default now()
);

-- 2.14 Audit Logs (Admin Read Only; written via service_role)
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_email text not null default 'system',
  role text not null default 'system',
  action text not null,
  entity_type text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3. INDEXES
-- ----------------------------------------------------------------------------
create index if not exists idx_profiles_role on public.profiles(role);
create index if not exists idx_vehicles_owner on public.vehicles(owner_id);
create index if not exists idx_vehicles_owner_primary on public.vehicles(owner_id, is_primary);
create index if not exists idx_service_centers_city_status on public.service_centers(city, partnership_status);
create index if not exists idx_service_centers_owner on public.service_centers(owner_id);
create index if not exists idx_partner_apps_applicant on public.partner_applications(applicant_id);
create index if not exists idx_partner_apps_status on public.partner_applications(status);
create index if not exists idx_dispatch_owner on public.dispatch_requests(owner_id, created_at desc);
create index if not exists idx_dispatch_vehicle on public.dispatch_requests(vehicle_id);
create index if not exists idx_dispatch_outreach_open on public.dispatch_requests(owner_outreach_approved, current_step);
create index if not exists idx_quotes_request on public.repair_quotes(request_id);
create index if not exists idx_quotes_partner on public.repair_quotes(partner_owner_id);
create index if not exists idx_bookings_owner on public.bookings(owner_id, created_at desc);
create index if not exists idx_bookings_request on public.bookings(request_id);
create index if not exists idx_extra_estimates_request on public.extra_estimates(request_id);
create index if not exists idx_extra_estimates_owner_status on public.extra_estimates(owner_id, status);
create index if not exists idx_maintenance_owner_type on public.maintenance_records(owner_id, record_type);
create index if not exists idx_maintenance_vehicle_due on public.maintenance_records(vehicle_id, due_date);
create index if not exists idx_documents_owner on public.vehicle_documents(owner_id, created_at desc);
create index if not exists idx_documents_expires on public.vehicle_documents(owner_id, expires_at);
create index if not exists idx_conversations_owner on public.ai_conversations(owner_id, updated_at desc);
create index if not exists idx_notifications_user_unread on public.notifications(user_id, is_read, created_at desc);
create index if not exists idx_ai_logs_created on public.ai_logs(created_at desc);
create index if not exists idx_audit_logs_created on public.audit_logs(created_at desc);

-- ----------------------------------------------------------------------------
-- 4. AUTH & SECURITY TRIGGERS
-- ----------------------------------------------------------------------------

-- 4.1 Automatically create public.profiles on auth.users signup.
--     NEVER accepts 'admin' from user metadata; defaults unknown roles to 'owner'.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_role text;
  safe_role text;
  safe_lang text;
begin
  requested_role := coalesce(new.raw_user_meta_data->>'role', 'owner');
  if requested_role = 'partner' then
    safe_role := 'partner';
  else
    safe_role := 'owner';
  end if;

  safe_lang := coalesce(new.raw_user_meta_data->>'language', 'uk');
  if safe_lang not in ('uk', 'ru', 'de', 'en') then
    safe_lang := 'uk';
  end if;

  insert into public.profiles (
    id,
    email,
    full_name,
    city,
    language,
    role,
    subscription_plan,
    gdpr_consent_at
  )
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), split_part(coalesce(new.email, 'owner'), '@', 1)),
    coalesce(nullif(trim(new.raw_user_meta_data->>'city'), ''), 'Київ'),
    safe_lang,
    safe_role,
    case when safe_role = 'partner' then 'business' else 'free' end,
    now()
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 4.2 Role helper functions (SECURITY DEFINER with locked search_path)
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false);
$$;

create or replace function public.is_partner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select role in ('partner', 'admin') from public.profiles where id = auth.uid()), false);
$$;

-- 4.3 Defense-in-depth trigger preventing users from escalating their own role or plan
--     Allows ONLY:
--       (a) Backend server using SUPABASE_SERVICE_ROLE_KEY (auth.role() = 'service_role')
--       (b) Authenticated platform admin (public.is_admin())
--       (c) Direct SQL Editor / DB owner sessions (session_user in postgres/supabase_admin with no user JWT)
--     Strictly blocks any browser/PostgREST authenticated or anon user from changing role or subscription_plan.
create or replace function public.prevent_profile_privilege_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  jwt_role text := coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), '');
  active_role text := coalesce(nullif(current_setting('role', true), ''), '');
begin
  if auth.role() = 'service_role'
     or active_role = 'service_role'
     or public.is_admin()
     or (
       session_user in ('postgres', 'supabase_admin')
       and jwt_role = ''
       and auth.uid() is null
     ) then
    return new;
  end if;

  if new.role is distinct from old.role then
    raise exception 'Permission denied: users cannot modify their own role.';
  end if;

  if new.subscription_plan is distinct from old.subscription_plan then
    raise exception 'Permission denied: subscription plan changes require verified billing or admin.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_prevent_profile_escalation on public.profiles;
create trigger trg_prevent_profile_escalation
  before update on public.profiles
  for each row execute function public.prevent_profile_privilege_escalation();

-- 4.3b Secure server/SQL-Editor-only helper to assign roles & plans cleanly
create or replace function public.assign_profile_role(
  target_email text,
  new_role text,
  new_plan text default null
)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  updated_row public.profiles;
begin
  if new_role not in ('owner', 'partner', 'admin') then
    raise exception 'Invalid role: %. Allowed values: owner, partner, admin.', new_role;
  end if;

  if new_plan is not null and new_plan not in ('free', 'premium', 'business') then
    raise exception 'Invalid subscription plan: %.', new_plan;
  end if;

  -- Backfill profile row first if the auth.users account existed before trigger creation
  insert into public.profiles (id, email, full_name, role, subscription_plan, gdpr_consent_at)
  select
    u.id,
    coalesce(u.email, ''),
    coalesce(nullif(trim(u.raw_user_meta_data->>'full_name'), ''), split_part(coalesce(u.email, 'user'), '@', 1)),
    'owner',
    'free',
    now()
  from auth.users u
  where lower(u.email) = lower(trim(target_email))
  on conflict (id) do nothing;

  update public.profiles
  set
    role = new_role,
    subscription_plan = coalesce(new_plan, subscription_plan),
    updated_at = now()
  where lower(email) = lower(trim(target_email))
  returning * into updated_row;

  if updated_row.id is null then
    raise exception 'No user found with email % in auth.users / public.profiles. Register this email in the app first.', target_email;
  end if;

  return updated_row;
end;
$$;

revoke all on function public.assign_profile_role(text, text, text) from public, anon, authenticated;
grant execute on function public.assign_profile_role(text, text, text) to service_role;

-- 4.4 updated_at triggers on all mutable tables
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'profiles', 'vehicles', 'service_centers', 'partner_applications',
    'dispatch_requests', 'repair_quotes', 'bookings', 'extra_estimates',
    'maintenance_records', 'vehicle_documents', 'ai_conversations'
  ]
  loop
    execute format('drop trigger if exists trg_%I_updated_at on public.%I;', tbl, tbl);
    execute format(
      'create trigger trg_%I_updated_at before update on public.%I for each row execute function public.set_updated_at();',
      tbl, tbl
    );
  end loop;
end $$;

-- ----------------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY (RLS) POLICIES FOR ALL 14 TABLES
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.vehicles enable row level security;
alter table public.service_centers enable row level security;
alter table public.partner_applications enable row level security;
alter table public.dispatch_requests enable row level security;
alter table public.repair_quotes enable row level security;
alter table public.bookings enable row level security;
alter table public.extra_estimates enable row level security;
alter table public.maintenance_records enable row level security;
alter table public.vehicle_documents enable row level security;
alter table public.ai_conversations enable row level security;
alter table public.notifications enable row level security;
alter table public.ai_logs enable row level security;
alter table public.audit_logs enable row level security;

-- 5.1 profiles
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles
  for select using (id = auth.uid() or public.is_admin());

drop policy if exists "profiles_update_own_no_escalation" on public.profiles;
create policy "profiles_update_own_no_escalation" on public.profiles
  for update
  using (id = auth.uid() or public.is_admin())
  with check (
    public.is_admin()
    or (id = auth.uid() and role = public.current_user_role())
  );

-- 5.2 vehicles (strict owner isolation)
drop policy if exists "vehicles_select_own_or_admin" on public.vehicles;
create policy "vehicles_select_own_or_admin" on public.vehicles
  for select using (owner_id = auth.uid() or public.is_admin());

drop policy if exists "vehicles_insert_own" on public.vehicles;
create policy "vehicles_insert_own" on public.vehicles
  for insert with check (owner_id = auth.uid());

drop policy if exists "vehicles_update_own_or_admin" on public.vehicles;
create policy "vehicles_update_own_or_admin" on public.vehicles
  for update using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());

drop policy if exists "vehicles_delete_own_or_admin" on public.vehicles;
create policy "vehicles_delete_own_or_admin" on public.vehicles
  for delete using (owner_id = auth.uid() or public.is_admin());

-- 5.3 service_centers
drop policy if exists "service_centers_select_public_verified" on public.service_centers;
create policy "service_centers_select_public_verified" on public.service_centers
  for select using (
    partnership_status in ('verified_partner', 'directory')
    or owner_id = auth.uid()
    or public.is_admin()
  );

drop policy if exists "service_centers_insert_partner_or_admin" on public.service_centers;
create policy "service_centers_insert_partner_or_admin" on public.service_centers
  for insert with check (
    public.is_admin()
    or (owner_id = auth.uid() and public.is_partner() and partnership_status = 'pending_approval')
  );

drop policy if exists "service_centers_update_owner_or_admin" on public.service_centers;
create policy "service_centers_update_owner_or_admin" on public.service_centers
  for update using (owner_id = auth.uid() or public.is_admin())
  with check (
    public.is_admin()
    or (owner_id = auth.uid() and partnership_status <> 'verified_partner')
  );

-- 5.4 partner_applications
drop policy if exists "partner_apps_select_own_or_admin" on public.partner_applications;
create policy "partner_apps_select_own_or_admin" on public.partner_applications
  for select using (applicant_id = auth.uid() or public.is_admin());

drop policy if exists "partner_apps_insert_self_pending" on public.partner_applications;
create policy "partner_apps_insert_self_pending" on public.partner_applications
  for insert with check (applicant_id = auth.uid() and status = 'pending');

drop policy if exists "partner_apps_update_admin_only" on public.partner_applications;
create policy "partner_apps_update_admin_only" on public.partner_applications
  for update using (public.is_admin()) with check (public.is_admin());

-- 5.5 dispatch_requests
drop policy if exists "dispatch_select_owner_partner_admin" on public.dispatch_requests;
create policy "dispatch_select_owner_partner_admin" on public.dispatch_requests
  for select using (
    owner_id = auth.uid()
    or public.is_admin()
    or (public.is_partner() and owner_outreach_approved = true)
  );

drop policy if exists "dispatch_insert_owner" on public.dispatch_requests;
create policy "dispatch_insert_owner" on public.dispatch_requests
  for insert with check (owner_id = auth.uid());

drop policy if exists "dispatch_update_owner_or_admin" on public.dispatch_requests;
create policy "dispatch_update_owner_or_admin" on public.dispatch_requests
  for update using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());

drop policy if exists "dispatch_delete_owner_or_admin" on public.dispatch_requests;
create policy "dispatch_delete_owner_or_admin" on public.dispatch_requests
  for delete using (owner_id = auth.uid() or public.is_admin());

-- 5.6 repair_quotes
drop policy if exists "quotes_select_owner_partner_admin" on public.repair_quotes;
create policy "quotes_select_owner_partner_admin" on public.repair_quotes
  for select using (
    partner_owner_id = auth.uid()
    or public.is_admin()
    or exists (
      select 1 from public.dispatch_requests dr
      where dr.id = request_id and dr.owner_id = auth.uid()
    )
  );

drop policy if exists "quotes_insert_partner_or_admin" on public.repair_quotes;
create policy "quotes_insert_partner_or_admin" on public.repair_quotes
  for insert with check (
    public.is_admin()
    or (
      public.is_partner()
      and partner_owner_id = auth.uid()
      and exists (
        select 1 from public.dispatch_requests dr
        where dr.id = request_id and dr.owner_outreach_approved = true
      )
    )
  );

drop policy if exists "quotes_update_partner_or_admin" on public.repair_quotes;
create policy "quotes_update_partner_or_admin" on public.repair_quotes
  for update using (partner_owner_id = auth.uid() or public.is_admin())
  with check (partner_owner_id = auth.uid() or public.is_admin());

-- 5.7 bookings (only vehicle owner can create a booking; partner can update status of assigned booking)
drop policy if exists "bookings_select_owner_partner_admin" on public.bookings;
create policy "bookings_select_owner_partner_admin" on public.bookings
  for select using (
    owner_id = auth.uid()
    or public.is_admin()
    or exists (
      select 1 from public.service_centers sc
      where sc.id = service_center_id and sc.owner_id = auth.uid()
    )
  );

drop policy if exists "bookings_insert_owner_only" on public.bookings;
create policy "bookings_insert_owner_only" on public.bookings
  for insert with check (owner_id = auth.uid());

drop policy if exists "bookings_update_owner_partner_admin" on public.bookings;
create policy "bookings_update_owner_partner_admin" on public.bookings
  for update using (
    owner_id = auth.uid()
    or public.is_admin()
    or exists (
      select 1 from public.service_centers sc
      where sc.id = service_center_id and sc.owner_id = auth.uid()
    )
  );

-- 5.8 extra_estimates (partner proposes pending_owner; ONLY owner can approve or decline)
drop policy if exists "extra_estimates_select_owner_partner_admin" on public.extra_estimates;
create policy "extra_estimates_select_owner_partner_admin" on public.extra_estimates
  for select using (
    owner_id = auth.uid()
    or public.is_admin()
    or exists (
      select 1 from public.service_centers sc
      where sc.id = service_center_id and sc.owner_id = auth.uid()
    )
  );

drop policy if exists "extra_estimates_insert_partner_pending" on public.extra_estimates;
create policy "extra_estimates_insert_partner_pending" on public.extra_estimates
  for insert with check (
    public.is_admin()
    or (
      status = 'pending_owner'
      and exists (
        select 1 from public.service_centers sc
        where sc.id = service_center_id and sc.owner_id = auth.uid()
      )
    )
  );

drop policy if exists "extra_estimates_update_owner_decision" on public.extra_estimates;
create policy "extra_estimates_update_owner_decision" on public.extra_estimates
  for update using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());

-- 5.9 maintenance_records (strict owner isolation)
drop policy if exists "maintenance_owner_all" on public.maintenance_records;
create policy "maintenance_owner_all" on public.maintenance_records
  for all using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());

-- 5.10 vehicle_documents (strict owner isolation)
drop policy if exists "documents_owner_all" on public.vehicle_documents;
create policy "documents_owner_all" on public.vehicle_documents
  for all using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());

-- 5.11 ai_conversations (strict owner isolation)
drop policy if exists "conversations_owner_all" on public.ai_conversations;
create policy "conversations_owner_all" on public.ai_conversations
  for all using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());

-- 5.12 notifications (strict user isolation)
drop policy if exists "notifications_user_select" on public.notifications;
create policy "notifications_user_select" on public.notifications
  for select using (user_id = auth.uid() or public.is_admin());

drop policy if exists "notifications_user_insert" on public.notifications;
create policy "notifications_user_insert" on public.notifications
  for insert with check (user_id = auth.uid() or public.is_admin());

drop policy if exists "notifications_user_update" on public.notifications;
create policy "notifications_user_update" on public.notifications
  for update using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

drop policy if exists "notifications_user_delete" on public.notifications;
create policy "notifications_user_delete" on public.notifications
  for delete using (user_id = auth.uid() or public.is_admin());

-- 5.13 ai_logs & audit_logs (Admin read only; writes via server service_role)
drop policy if exists "ai_logs_admin_select" on public.ai_logs;
create policy "ai_logs_admin_select" on public.ai_logs
  for select using (public.is_admin());

drop policy if exists "audit_logs_admin_select" on public.audit_logs;
create policy "audit_logs_admin_select" on public.audit_logs
  for select using (public.is_admin());

-- ----------------------------------------------------------------------------
-- 6. PRIVATE SUPABASE STORAGE BUCKETS & OBJECT RLS POLICIES
--    Files MUST be stored under '<auth.uid()>/<filename>' so no user can read
--    or overwrite another user's private documents or vehicle photos.
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'vehicle-documents',
    'vehicle-documents',
    false,
    10485760,
    array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'vehicle-media',
    'vehicle-media',
    false,
    15728640,
    array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime']
  )
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "storage_vehicle_docs_select" on storage.objects;
create policy "storage_vehicle_docs_select" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'vehicle-documents'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

drop policy if exists "storage_vehicle_docs_insert" on storage.objects;
create policy "storage_vehicle_docs_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'vehicle-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "storage_vehicle_docs_update" on storage.objects;
create policy "storage_vehicle_docs_update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'vehicle-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "storage_vehicle_docs_delete" on storage.objects;
create policy "storage_vehicle_docs_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'vehicle-documents'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

drop policy if exists "storage_vehicle_media_select" on storage.objects;
create policy "storage_vehicle_media_select" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'vehicle-media'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

drop policy if exists "storage_vehicle_media_insert" on storage.objects;
create policy "storage_vehicle_media_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'vehicle-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "storage_vehicle_media_update" on storage.objects;
create policy "storage_vehicle_media_update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'vehicle-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "storage_vehicle_media_delete" on storage.objects;
create policy "storage_vehicle_media_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'vehicle-media'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );
