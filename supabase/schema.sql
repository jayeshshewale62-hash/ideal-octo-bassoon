-- ════════════════════════════════════════════════════════════════════
-- dontletitdie.lol — complete Supabase schema
-- Run this whole file once in Supabase → SQL Editor → New query → Run.
-- It is idempotent: safe to re-run.
-- ════════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto;

-- ────────────────────────────────────────────────────────────────────
-- 1. site_state (singleton row id = 1)
-- ────────────────────────────────────────────────────────────────────
create table if not exists public.site_state (
  id                  int primary key default 1 check (id = 1),
  expires_at          timestamptz not null default (now() + interval '60 minutes'),
  is_locked           boolean     not null default false,
  current_savior_id   uuid,
  total_saves         int         not null default 0,
  total_sabotages     int         not null default 0,
  total_pool_cents    int         not null default 0,
  total_clicks        int         not null default 0,
  closest_save_sec    int,
  closest_save_handle text,
  reactions           jsonb       not null default '{"😱":0,"🔥":0,"💀":0,"🙏":0}'::jsonb,
  updated_at          timestamptz not null default now()
);

insert into public.site_state (id) values (1) on conflict (id) do nothing;

-- ────────────────────────────────────────────────────────────────────
-- 2. saviors
-- ────────────────────────────────────────────────────────────────────
create table if not exists public.saviors (
  id               uuid primary key default gen_random_uuid(),
  name             text        not null check (char_length(name) between 1 and 40),
  handle           text        not null check (char_length(handle) between 1 and 31),
  platform         text        not null check (platform in ('youtube','instagram','x','tiktok')),
  profile_url      text        not null check (profile_url like 'https://%'),
  youtube_video_id text        check (youtube_video_id is null or youtube_video_id ~ '^[A-Za-z0-9_-]{11}$'),
  message          text        not null default '' check (char_length(message) <= 100),
  is_mega          boolean     not null default false,
  paid_cents       int         not null default 0,
  saved_with_sec   int         not null default 0,
  claimed_at       timestamptz not null default now(),
  dethroned_at     timestamptz,
  held_seconds     int,
  clicks           int         not null default 0,
  is_hidden        boolean     not null default false
);

create index if not exists saviors_held_idx    on public.saviors (held_seconds desc nulls last) where is_hidden = false;
create index if not exists saviors_claimed_idx on public.saviors (claimed_at desc);

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'site_state_current_savior_fk') then
    alter table public.site_state
      add constraint site_state_current_savior_fk
      foreign key (current_savior_id) references public.saviors(id) on delete set null;
  end if;
end $$;

-- ────────────────────────────────────────────────────────────────────
-- 3. battle_events (payment_id UNIQUE = webhook idempotency)
-- ────────────────────────────────────────────────────────────────────
create table if not exists public.battle_events (
  id                     uuid primary key default gen_random_uuid(),
  payment_id             text        not null unique,
  event_type             text        not null check (event_type in ('save','mega_save','sabotage')),
  actor_name             text        not null,
  actor_handle           text        not null,
  platform               text        not null,
  message                text        not null default '',
  amount_cents           int         not null default 0,
  remaining_sec_snapshot int         not null default 0,
  is_hidden              boolean     not null default false,
  created_at             timestamptz not null default now()
);

create index if not exists battle_events_created_idx on public.battle_events (created_at desc);

-- ────────────────────────────────────────────────────────────────────
-- 4. Atomic RPCs (security definer, FOR UPDATE row lock on site_state)
-- ────────────────────────────────────────────────────────────────────

-- 4a. SAVE / MEGA SAVE — resets the clock to 60:00 and crowns a new savior.
create or replace function public.apply_save_payment(
  p_payment_id       text,
  p_is_mega          boolean,
  p_name             text,
  p_handle           text,
  p_platform         text,
  p_profile_url      text,
  p_youtube_video_id text,
  p_message          text,
  p_amount_cents     int
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_state     public.site_state%rowtype;
  v_now       timestamptz := now();
  v_remaining int;
  v_savior_id uuid;
begin
  -- Serialize every payment on the singleton row.
  select * into v_state from public.site_state where id = 1 for update;

  -- Idempotency: the same payment never applies twice.
  if exists (select 1 from public.battle_events where payment_id = p_payment_id) then
    return jsonb_build_object('status', 'duplicate');
  end if;

  -- Game over: lock forever, never overwrite the Immortalized Final Savior.
  if v_state.is_locked or v_state.expires_at <= v_now then
    if not v_state.is_locked then
      update public.site_state set is_locked = true, updated_at = v_now where id = 1;
      update public.saviors
         set dethroned_at = v_state.expires_at,
             held_seconds = greatest(0, floor(extract(epoch from (v_state.expires_at - claimed_at)))::int)
       where id = v_state.current_savior_id and dethroned_at is null;
    end if;
    return jsonb_build_object('status', 'locked');
  end if;

  v_remaining := greatest(0, floor(extract(epoch from (v_state.expires_at - v_now)))::int);

  -- Dethrone the outgoing savior and bank their survival time.
  if v_state.current_savior_id is not null then
    update public.saviors
       set dethroned_at = v_now,
           held_seconds = greatest(0, floor(extract(epoch from (v_now - claimed_at)))::int)
     where id = v_state.current_savior_id and dethroned_at is null;
  end if;

  insert into public.saviors
    (name, handle, platform, profile_url, youtube_video_id, message, is_mega, paid_cents, saved_with_sec, claimed_at)
  values
    (p_name, p_handle, p_platform, p_profile_url, nullif(p_youtube_video_id, ''), coalesce(p_message, ''),
     coalesce(p_is_mega, false), p_amount_cents, v_remaining, v_now)
  returning id into v_savior_id;

  insert into public.battle_events
    (payment_id, event_type, actor_name, actor_handle, platform, message, amount_cents, remaining_sec_snapshot, created_at)
  values
    (p_payment_id, case when p_is_mega then 'mega_save' else 'save' end, p_name, p_handle, p_platform,
     coalesce(p_message, ''), p_amount_cents, v_remaining, v_now);

  update public.site_state
     set expires_at          = v_now + interval '60 minutes',
         current_savior_id   = v_savior_id,
         total_saves         = total_saves + 1,
         total_pool_cents    = total_pool_cents + p_amount_cents,
         closest_save_sec    = case when closest_save_sec is null or v_remaining < closest_save_sec
                                    then v_remaining else closest_save_sec end,
         closest_save_handle = case when closest_save_sec is null or v_remaining < closest_save_sec
                                    then p_handle else closest_save_handle end,
         updated_at          = v_now
   where id = 1;

  return jsonb_build_object('status', 'applied', 'savior_id', v_savior_id, 'remaining_sec', v_remaining);
end;
$$;

-- 4b. SABOTAGE — shaves 5:00 off, but never below a 10-second clutch window.
create or replace function public.apply_sabotage_payment(
  p_payment_id   text,
  p_name         text,
  p_handle       text,
  p_platform     text,
  p_message      text,
  p_amount_cents int
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_state       public.site_state%rowtype;
  v_now         timestamptz := now();
  v_remaining   int;
  v_new_expires timestamptz;
begin
  select * into v_state from public.site_state where id = 1 for update;

  if exists (select 1 from public.battle_events where payment_id = p_payment_id) then
    return jsonb_build_object('status', 'duplicate');
  end if;

  if v_state.is_locked or v_state.expires_at <= v_now then
    if not v_state.is_locked then
      update public.site_state set is_locked = true, updated_at = v_now where id = 1;
      update public.saviors
         set dethroned_at = v_state.expires_at,
             held_seconds = greatest(0, floor(extract(epoch from (v_state.expires_at - claimed_at)))::int)
       where id = v_state.current_savior_id and dethroned_at is null;
    end if;
    return jsonb_build_object('status', 'locked');
  end if;

  v_remaining := greatest(0, floor(extract(epoch from (v_state.expires_at - v_now)))::int);

  -- Panic floor: only cut when more than 10s remain, and clamp at now()+10s.
  if v_state.expires_at - v_now > interval '10 seconds' then
    v_new_expires := greatest(v_state.expires_at - interval '5 minutes', v_now + interval '10 seconds');
  else
    v_new_expires := v_state.expires_at;
  end if;

  insert into public.battle_events
    (payment_id, event_type, actor_name, actor_handle, platform, message, amount_cents, remaining_sec_snapshot, created_at)
  values
    (p_payment_id, 'sabotage', p_name, p_handle, p_platform, coalesce(p_message, ''), p_amount_cents, v_remaining, v_now);

  update public.site_state
     set expires_at       = v_new_expires,
         total_sabotages  = total_sabotages + 1,
         total_pool_cents = total_pool_cents + p_amount_cents,
         updated_at       = v_now
   where id = 1;

  return jsonb_build_object(
    'status', 'applied',
    'remaining_sec', v_remaining,
    'new_remaining_sec', greatest(0, floor(extract(epoch from (v_new_expires - v_now)))::int)
  );
end;
$$;

-- 4c. Outbound click tracking — returns the verified profile URL (or null).
create or replace function public.increment_savior_clicks(p_savior_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_url text;
begin
  update public.saviors
     set clicks = clicks + 1
   where id = p_savior_id and is_hidden = false
  returning profile_url into v_url;

  if v_url is not null then
    update public.site_state set total_clicks = total_clicks + 1 where id = 1;
  end if;

  return v_url;
end;
$$;

-- 4d. Crowd reactions counter (allow-listed emoji only).
create or replace function public.increment_reaction(p_emoji text)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int;
begin
  if p_emoji not in ('😱','🔥','💀','🙏') then
    raise exception 'invalid reaction';
  end if;

  update public.site_state
     set reactions = jsonb_set(
           reactions,
           array[p_emoji],
           to_jsonb(coalesce((reactions ->> p_emoji)::int, 0) + 1),
           true)
   where id = 1
  returning (reactions ->> p_emoji)::int into v_count;

  return v_count;
end;
$$;

-- Only the server (service_role) may execute the mutating RPCs.
revoke all on function public.apply_save_payment(text, boolean, text, text, text, text, text, text, int) from public, anon, authenticated;
revoke all on function public.apply_sabotage_payment(text, text, text, text, text, int)                   from public, anon, authenticated;
revoke all on function public.increment_savior_clicks(uuid)                                               from public, anon, authenticated;
revoke all on function public.increment_reaction(text)                                                    from public, anon, authenticated;
grant execute on function public.apply_save_payment(text, boolean, text, text, text, text, text, text, int) to service_role;
grant execute on function public.apply_sabotage_payment(text, text, text, text, text, int)                   to service_role;
grant execute on function public.increment_savior_clicks(uuid)                                               to service_role;
grant execute on function public.increment_reaction(text)                                                    to service_role;

-- ────────────────────────────────────────────────────────────────────
-- 5. Row Level Security — public reads of non-hidden rows, writes via service_role only
-- ────────────────────────────────────────────────────────────────────
alter table public.site_state    enable row level security;
alter table public.saviors       enable row level security;
alter table public.battle_events enable row level security;

drop policy if exists "public read site_state"    on public.site_state;
drop policy if exists "public read saviors"       on public.saviors;
drop policy if exists "public read battle_events" on public.battle_events;

create policy "public read site_state"    on public.site_state    for select to anon, authenticated using (true);
create policy "public read saviors"       on public.saviors       for select to anon, authenticated using (is_hidden = false);
create policy "public read battle_events" on public.battle_events for select to anon, authenticated using (is_hidden = false);

-- No insert/update/delete policies exist for anon/authenticated, so only
-- service_role (which bypasses RLS) can write. Belt-and-braces:
revoke insert, update, delete on public.site_state, public.saviors, public.battle_events from anon, authenticated;
grant select on public.site_state, public.saviors, public.battle_events to anon, authenticated;

-- ────────────────────────────────────────────────────────────────────
-- 6. Realtime publication
-- ────────────────────────────────────────────────────────────────────
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'site_state') then
    alter publication supabase_realtime add table public.site_state;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'battle_events') then
    alter publication supabase_realtime add table public.battle_events;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'saviors') then
    alter publication supabase_realtime add table public.saviors;
  end if;
end $$;

-- ────────────────────────────────────────────────────────────────────
-- Moderation cheatsheet (run manually):
--   update public.saviors set is_hidden = true where handle = 'badactor';
--   update public.battle_events set is_hidden = true where actor_handle = 'badactor';
-- Launch / restart the clock (60 minutes from now):
--   update public.site_state set expires_at = now() + interval '60 minutes', is_locked = false where id = 1;
-- ════════════════════════════════════════════════════════════════════
