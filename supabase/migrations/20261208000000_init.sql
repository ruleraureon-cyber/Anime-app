-- AURA initial schema. Every user-owned table has row-level security: a user can only see and change their own rows.
-- Admin access is role-based (profiles.role) and limited to content and aggregate operational data —
-- admins have NO policy granting access to progress photos, reflections, measurements or chat content.

create extension if not exists pgcrypto;

-- ───────────────────────── Roles ─────────────────────────
create type public.app_role as enum ('user', 'editor', 'admin');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 40),
  avatar jsonb,
  birth_year int check (birth_year between 1900 and 2100),
  role public.app_role not null default 'user',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.is_staff() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('editor', 'admin'));
$$;
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- New auth user → profile row.
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Users may edit their own profile but never their role.
create or replace function public.protect_role() returns trigger language plpgsql as $$
begin
  -- Applies to app users (role 'authenticated'); the service role and database owner can assign roles.
  if new.role is distinct from old.role and current_user in ('authenticated', 'anon') and not public.is_admin() then
    raise exception 'role can only be changed by an admin';
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger profiles_protect_role before update on public.profiles for each row execute function public.protect_role();

-- ───────────────────────── Content (admin-editable, world-readable when published) ─────────────────────────
create table public.characters (
  id text primary key,
  name text not null,
  series text not null,
  gender text not null,
  tags text[] not null default '{}',
  tagline text not null default '',
  accent text[] not null default '{}',
  canon jsonb not null default '{}',            -- what the source material shows
  interpretation jsonb not null default '{}',   -- AURA's real-world interpretation (kept separate on purpose)
  realism jsonb not null default '{}',
  hints jsonb not null default '{}',
  similar_ids text[] not null default '{}',
  published boolean not null default true,
  updated_at timestamptz not null default now()
);
create table public.character_traits (
  id bigint generated always as identity primary key,
  character_id text not null references public.characters (id) on delete cascade,
  aspect text not null check (aspect in ('physique','appearance','fashion','lifestyle','mindset','personality','discipline','hairstyle')),
  kind text not null check (kind in ('canon','interpretation')),
  body text not null,
  unique (character_id, aspect, kind)
);
-- Only original or properly licensed artwork. Each asset records its licence so unlicensed art can't be published.
create table public.licensed_assets (
  id uuid primary key default gen_random_uuid(),
  character_id text references public.characters (id) on delete set null,
  storage_path text not null,
  source text not null check (source in ('original','licensed')),
  licence text not null,
  licence_expires date,
  attribution text,
  approved boolean not null default false,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);
create table public.exercises (
  id text primary key,
  data jsonb not null,
  published boolean not null default true,
  updated_at timestamptz not null default now()
);
create table public.faq_questions (
  id text primary key,
  category text not null,
  question text not null,
  keywords text[] not null default '{}',
  route text,
  published boolean not null default true,
  updated_at timestamptz not null default now()
);
create table public.faq_answers (
  question_id text primary key references public.faq_questions (id) on delete cascade,
  answer text not null,
  updated_at timestamptz not null default now()
);
create table public.achievements (
  id text primary key,
  name text not null,
  description text not null,
  condition jsonb not null,
  icon text not null
);
create table public.app_content (
  key text primary key,          -- e.g. 'hairstyles', 'styles', 'mindset', 'habits', 'care', 'meals'
  data jsonb not null,
  updated_at timestamptz not null default now()
);
create table public.ai_prompts (
  id text primary key,           -- e.g. 'router', 'fitness', 'nutrition', 'guide'
  system_prompt text not null,
  model_tier text not null default 'standard' check (model_tier in ('fast','standard')),
  version int not null default 1,
  updated_by uuid references public.profiles (id),
  updated_at timestamptz not null default now()
);
create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null,
  starts_on date not null,
  ends_on date not null check (ends_on >= starts_on),
  rules jsonb not null default '{}',
  published boolean not null default false
);

-- ───────────────────────── User data ─────────────────────────
create table public.assessments (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
create table public.goals (
  user_id uuid primary key references auth.users (id) on delete cascade,
  main_goal text not null,
  priorities text[] not null default '{}',
  updated_at timestamptz not null default now()
);
create table public.user_inspirations (
  user_id uuid not null references auth.users (id) on delete cascade,
  character_id text not null,
  aspects text[] not null default '{}',
  custom jsonb,                   -- user-created "custom inspiration" (no external art)
  created_at timestamptz not null default now(),
  primary key (user_id, character_id)
);
create table public.transformation_plans (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  version int not null,
  data jsonb not null,
  activated_at timestamptz,
  is_active boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index transformation_plans_one_active on public.transformation_plans (user_id) where is_active;
create table public.daily_tasks (
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  task_id text not null,
  status text not null check (status in ('done','skipped','rescheduled')),
  reason text,
  rescheduled_to date,
  updated_at timestamptz not null default now(),
  primary key (user_id, date, task_id)
);
create view public.habit_logs with (security_invoker = true) as
  select user_id, date, substring(task_id from 7) as habit_id, status, updated_at
  from public.daily_tasks where task_id like 'habit:%';
create table public.workouts (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  template_id text not null,
  template_name text not null,
  started_at timestamptz not null,
  finished_at timestamptz not null
);
create table public.workout_sets (
  id bigint generated always as identity primary key,
  workout_id text not null references public.workouts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  exercise_id text not null,
  set_index int not null check (set_index >= 0),
  reps int check (reps between 0 and 1000),
  seconds int check (seconds between 0 and 36000),
  weight_kg numeric(6,2) check (weight_kg between 0 and 1000),
  unique (workout_id, exercise_id, set_index)
);
create table public.nutrition_logs (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  name text not null check (char_length(name) <= 200),
  protein_g int check (protein_g between 0 and 1000),
  kcal int check (kcal between 0 and 20000)
);
create table public.hydration_logs (
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  glasses int not null check (glasses between 0 and 50),
  primary key (user_id, date)
);
create table public.progress_measurements (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  weight_kg numeric(5,1), waist_cm numeric(5,1), chest_cm numeric(5,1), arm_cm numeric(5,1),
  note text
);
create table public.progress_photos (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  storage_path text not null,
  note text,
  created_at timestamptz not null default now()
);
create table public.reflections (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  prompt text not null,
  text text not null check (char_length(text) <= 10000)
);
create table public.wardrobe_items (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  type text not null check (type in ('top','bottom','outerwear','shoes','accessory','dress')),
  color text not null
);
create table public.saved_outfits (
  user_id uuid not null references auth.users (id) on delete cascade,
  outfit_key text not null,
  primary key (user_id, outfit_key)
);
create table public.avatar_looks (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  config jsonb not null,
  created_at timestamptz not null default now()
);
create table public.user_achievements (
  user_id uuid not null references auth.users (id) on delete cascade,
  achievement_id text not null references public.achievements (id) on delete cascade,
  unlocked_at timestamptz not null default now(),
  primary key (user_id, achievement_id)
);
create table public.notification_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  daily boolean not null default false,
  daily_time text not null default '08:00' check (daily_time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  workout boolean not null default false
);
create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  title text not null,
  body text not null,
  sent_at timestamptz not null default now(),
  read_at timestamptz
);
create table public.consent_records (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  consent_type text not null,
  granted boolean not null,
  version text not null,
  recorded_at timestamptz not null default now()
);

-- Subscriptions are written only by the server (RevenueCat / Stripe webhooks with the service role).
create table public.subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  provider text not null check (provider in ('revenuecat','stripe')),
  product_id text,
  status text not null check (status in ('active','grace','expired','cancelled','billing_issue')),
  period text check (period in ('monthly','annual')),
  expires_at timestamptz,
  original_transaction_id text,
  updated_at timestamptz not null default now()
);
create table public.subscription_events (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users (id) on delete set null,
  provider text not null,
  event_type text not null,
  event_id text unique,           -- idempotency for webhook retries
  product_id text,
  period text,
  price_cents int,
  currency text,
  received_at timestamptz not null default now()
);

-- AI: conversations are stored only when the user has a cloud account; usage/cost is tracked for every call.
create table public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create table public.ai_messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references public.ai_conversations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  text text not null,
  specialist text,
  created_at timestamptz not null default now()
);
create table public.ai_usage (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users (id) on delete set null,
  device_id text,
  day date not null default current_date,
  kind text not null check (kind in ('chat','route','image')),
  specialist text,
  model text,
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  cache_read_tokens int not null default 0,
  cost_usd numeric(10,6) not null default 0,
  cached boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.content_reports (
  id bigint generated always as identity primary key,
  reporter uuid references auth.users (id) on delete set null,
  target_type text not null,
  target_id text not null,
  reason text not null,
  status text not null default 'open' check (status in ('open','actioned','dismissed')),
  created_at timestamptz not null default now()
);
create table public.error_logs (
  id bigint generated always as identity primary key,
  source text not null check (source in ('mobile','server','admin')),
  message text not null,
  context jsonb,                  -- never contains personal data; see server/app/errors.py
  created_at timestamptz not null default now()
);
create table public.audit_log (
  id bigint generated always as identity primary key,
  actor uuid references auth.users (id) on delete set null,
  action text not null,
  target text,
  created_at timestamptz not null default now()
);

-- ───────────────────────── Indexes ─────────────────────────
create index on public.daily_tasks (user_id, date desc);
create index on public.workouts (user_id, date desc);
create index on public.workout_sets (user_id, exercise_id);
create index on public.nutrition_logs (user_id, date desc);
create index on public.progress_measurements (user_id, date desc);
create index on public.progress_photos (user_id, date desc);
create index on public.reflections (user_id, date desc);
create index on public.transformation_plans (user_id, created_at desc);
create index on public.consent_records (user_id, recorded_at desc);
create index on public.ai_messages (conversation_id, created_at);
create index on public.ai_usage (user_id, day);
create index on public.ai_usage (device_id, day) where device_id is not null;
create index on public.ai_usage (day);
create index on public.character_traits (character_id);
create index on public.characters using gin (tags);
create index on public.faq_questions using gin (keywords);
create index on public.subscription_events (received_at desc);
create index on public.error_logs (created_at desc);

-- ───────────────────────── Row-level security ─────────────────────────
do $$
declare t text;
begin
  -- Tables owned by a user via user_id: owner has full access.
  foreach t in array array['assessments','goals','user_inspirations','transformation_plans','daily_tasks','workouts','workout_sets',
    'nutrition_logs','hydration_logs','progress_measurements','progress_photos','reflections','wardrobe_items','saved_outfits',
    'avatar_looks','notification_settings','notifications','ai_conversations','ai_messages'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy owner_all on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
  -- Read-own only (written by the server with the service role).
  foreach t in array array['subscriptions','user_achievements','ai_usage'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy owner_read on public.%I for select to authenticated using (user_id = auth.uid())', t);
  end loop;
  -- Published content: readable by everyone, writable by staff.
  foreach t in array array['characters','exercises','faq_questions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy public_read on public.%I for select using (published or public.is_staff())', t);
    execute format('create policy staff_write on public.%I for all to authenticated using (public.is_staff()) with check (public.is_staff())', t);
  end loop;
  foreach t in array array['character_traits','faq_answers','achievements','app_content'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy public_read on public.%I for select using (true)', t);
    execute format('create policy staff_write on public.%I for all to authenticated using (public.is_staff()) with check (public.is_staff())', t);
  end loop;
  -- Staff only.
  foreach t in array array['licensed_assets','challenges','ai_prompts','content_reports','error_logs','subscription_events','audit_log'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy staff_all on public.%I for all to authenticated using (public.is_staff()) with check (public.is_staff())', t);
  end loop;
end $$;

create policy published_challenges on public.challenges for select using (published);
create policy report_insert on public.content_reports for insert to authenticated with check (reporter = auth.uid());
create policy approved_assets on public.licensed_assets for select using (approved);
-- Admins can see aggregate AI usage (no message content) and subscription status (no payment details).
create policy admin_read_usage on public.ai_usage for select to authenticated using (public.is_admin());
create policy admin_read_subs on public.subscriptions for select to authenticated using (public.is_admin());

alter table public.profiles enable row level security;
create policy own_profile_read on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
create policy own_profile_update on public.profiles for update to authenticated using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

alter table public.consent_records enable row level security;
create policy own_consents_read on public.consent_records for select to authenticated using (user_id = auth.uid());
create policy own_consents_insert on public.consent_records for insert to authenticated with check (user_id = auth.uid());
-- consent records are append-only: no update/delete policy (deleted only by account deletion cascade).

-- ───────────────────────── Storage ─────────────────────────
insert into storage.buckets (id, name, public) values ('progress-photos', 'progress-photos', false) on conflict do nothing;
insert into storage.buckets (id, name, public) values ('character-art', 'character-art', true) on conflict do nothing;

-- Progress photos: private, path must start with the owner's user id. No admin policy exists.
create policy photos_owner_select on storage.objects for select to authenticated using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy photos_owner_insert on storage.objects for insert to authenticated with check (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy photos_owner_update on storage.objects for update to authenticated using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy photos_owner_delete on storage.objects for delete to authenticated using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = auth.uid()::text);
-- Character art: public read, staff write.
create policy art_staff_write on storage.objects for all to authenticated using (bucket_id = 'character-art' and public.is_staff()) with check (bucket_id = 'character-art' and public.is_staff());

-- ───────────────────────── Data rights ─────────────────────────
-- Complete export of the caller's own data (UK GDPR access/portability). Runs as the caller, so RLS applies.
create or replace function public.export_my_data() returns jsonb language sql stable security invoker set search_path = public as $$
  select jsonb_build_object(
    'exported_at', now(),
    'profile', (select to_jsonb(p) - 'role' from profiles p where id = auth.uid()),
    'assessment', (select data from assessments where user_id = auth.uid()),
    'goals', (select to_jsonb(g) from goals g where user_id = auth.uid()),
    'inspirations', (select coalesce(jsonb_agg(to_jsonb(i)), '[]') from user_inspirations i where user_id = auth.uid()),
    'plans', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from transformation_plans x where user_id = auth.uid()),
    'daily_tasks', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from daily_tasks x where user_id = auth.uid()),
    'workouts', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from workouts x where user_id = auth.uid()),
    'workout_sets', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from workout_sets x where user_id = auth.uid()),
    'nutrition', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from nutrition_logs x where user_id = auth.uid()),
    'hydration', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from hydration_logs x where user_id = auth.uid()),
    'measurements', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from progress_measurements x where user_id = auth.uid()),
    'photos', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from progress_photos x where user_id = auth.uid()),
    'reflections', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from reflections x where user_id = auth.uid()),
    'wardrobe', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from wardrobe_items x where user_id = auth.uid()),
    'saved_outfits', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from saved_outfits x where user_id = auth.uid()),
    'avatar_looks', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from avatar_looks x where user_id = auth.uid()),
    'consents', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from consent_records x where user_id = auth.uid()),
    'ai_messages', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from ai_messages x where user_id = auth.uid()),
    'subscription', (select to_jsonb(s) - 'original_transaction_id' from subscriptions s where user_id = auth.uid())
  );
$$;
grant execute on function public.export_my_data() to authenticated;

-- Admin reporting views (aggregates only — no personal content).
create view public.admin_ai_usage_daily with (security_invoker = true) as
  select day, kind, specialist, model, count(*) as calls, sum(input_tokens) as input_tokens, sum(output_tokens) as output_tokens,
         sum(cache_read_tokens) as cache_read_tokens, sum(cost_usd) as cost_usd, count(*) filter (where cached) as cache_hits
  from public.ai_usage group by 1,2,3,4;
create view public.admin_subscription_summary with (security_invoker = true) as
  select status, period, count(*) as subscribers from public.subscriptions group by 1,2;
