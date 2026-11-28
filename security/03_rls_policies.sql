-- ============================================================================
-- 03_rls_policies.sql
--
-- Replaces the existing row level security policies with least-privilege ones.
--
-- BEFORE YOU RUN THIS
--   1. Run 01_audit_queries.sql and SAVE the output of query 2 (your current
--      policies). This script drops every policy on the tables listed below.
--   2. Run 02_payment_hardening.sql, and deploy the new application code. The
--      new payment code writes with the server key; the old code wrote with the
--      user's own session and would stop working once these policies are in.
--   3. Prefer a staging copy of your project first, or run this at a quiet time.
--
-- The whole script is one transaction: if any statement fails, nothing changes.
--
-- WHAT THE APP NEEDS (from reading the code)
--   The browser reads/writes only these tables, so these get real policies:
--     profiles, estates, charges, visitor_codes, notifications, payments,
--     electricity_tokens
--   Every other table is only touched by server code using the service-role
--   key (which bypasses RLS), so those become server-only: RLS on, no policies,
--   and no access for the anon/authenticated roles at all.
-- ============================================================================

begin;

-- ---------------------------------------------------------------------------
-- Helpers. SECURITY DEFINER so they can read profiles without recursing into
-- the profiles policies that call them.
-- ---------------------------------------------------------------------------
create or replace function public.auth_user_role()
returns text
language sql stable security definer
set search_path = public
as $$ select role::text from public.profiles where id = auth.uid() $$;

create or replace function public.auth_user_estate()
returns uuid
language sql stable security definer
set search_path = public
as $$ select estate_id from public.profiles where id = auth.uid() $$;

revoke all on function public.auth_user_role()   from public, anon;
revoke all on function public.auth_user_estate() from public, anon;
grant execute on function public.auth_user_role()   to authenticated;
grant execute on function public.auth_user_estate() to authenticated;

-- ---------------------------------------------------------------------------
-- Turn RLS on and drop every existing policy on the tables we manage.
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
  r record;
  managed text[] := array[
    -- used from the browser
    'profiles','estates','charges','visitor_codes','notifications','payments','electricity_tokens',
    -- server-only
    'announcements','estate_requests','estate_subscriptions','estate_wallets','estate_features',
    'estate_terms','resident_terms_acceptance','resident_billing_plans','platform_earnings',
    'settlement_requests','subscription_plans'
  ];
begin
  foreach t in array managed loop
    if to_regclass('public.' || t) is not null then
      execute format('alter table public.%I enable row level security', t);
      for r in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
        execute format('drop policy %I on public.%I', r.policyname, t);
      end loop;
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Server-only tables: no policies, and no direct access for browser roles.
-- (The server uses the service role, which bypasses RLS and keeps its grants.)
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'announcements','estate_requests','estate_subscriptions','estate_wallets','estate_features',
    'estate_terms','resident_terms_acceptance','resident_billing_plans','platform_earnings',
    'settlement_requests','subscription_plans'
  ] loop
    if to_regclass('public.' || t) is not null then
      execute format('revoke all on table public.%I from anon, authenticated', t);
    end if;
  end loop;
end $$;

-- Browser tables: nobody who is not logged in gets anything.
revoke all on table public.profiles, public.estates, public.charges, public.visitor_codes,
                    public.notifications, public.payments, public.electricity_tokens
  from anon;

-- ---------------------------------------------------------------------------
-- profiles
--   own row                      -> read / update (not role or estate: see trigger)
--   admin & security of an estate -> read that estate's people
--   admin                         -> read unassigned residents; manage people in
--                                    their own estate
--   Residents can NOT read each other (their gate QR token is a credential).
-- ---------------------------------------------------------------------------
create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = auth.uid());

create policy profiles_select_estate_staff on public.profiles
  for select to authenticated
  using (
    estate_id is not null
    and estate_id = (select public.auth_user_estate())
    and (select public.auth_user_role()) in ('admin', 'security')
  );

create policy profiles_select_unassigned_for_admin on public.profiles
  for select to authenticated
  using (
    estate_id is null
    and role::text = 'resident'
    and (select public.auth_user_role()) = 'admin'
  );

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create policy profiles_update_admin on public.profiles
  for update to authenticated
  using (
    (select public.auth_user_role()) = 'admin'
    and (
      estate_id = (select public.auth_user_estate())
      or (estate_id is null and role::text = 'resident')
    )
  )
  with check (
    (select public.auth_user_role()) = 'admin'
    and (estate_id is null or estate_id = (select public.auth_user_estate()))
  );

-- No insert/delete policies: profiles are created and removed by the server.

-- RLS cannot restrict individual columns, so this trigger guards the two that
-- matter. Server code (service role) and the SQL editor have no end-user
-- identity (auth.uid() is null) and are allowed through.
create or replace function public.profiles_guard_privileged_columns()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  v_role   text;
  v_estate uuid;
begin
  if auth.uid() is null then
    return new;
  end if;

  v_role   := public.auth_user_role();
  v_estate := public.auth_user_estate();

  if new.id is distinct from old.id then
    raise exception 'profile id cannot be changed';
  end if;

  if new.role is distinct from old.role then
    -- Only an admin may change a role, never their own, and never to superadmin.
    if v_role is distinct from 'admin'
       or old.id = auth.uid()
       or new.role::text not in ('resident', 'security', 'admin') then
      raise exception 'not allowed to change role';
    end if;
  end if;

  if new.estate_id is distinct from old.estate_id then
    -- Only an admin may move people, and only into / out of their own estate.
    if v_role is distinct from 'admin'
       or not (new.estate_id is null or new.estate_id = v_estate)
       or not (old.estate_id is null or old.estate_id = v_estate) then
      raise exception 'not allowed to change estate';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard
  before update on public.profiles
  for each row execute function public.profiles_guard_privileged_columns();

-- ---------------------------------------------------------------------------
-- estates: members read their own estate; its admin edits it.
-- ---------------------------------------------------------------------------
create policy estates_select_member on public.estates
  for select to authenticated
  using (id = (select public.auth_user_estate()));

create policy estates_update_admin on public.estates
  for update to authenticated
  using (
    id = (select public.auth_user_estate())
    and (select public.auth_user_role()) = 'admin'
  )
  with check (
    id = (select public.auth_user_estate())
    and (select public.auth_user_role()) = 'admin'
  );

-- ---------------------------------------------------------------------------
-- charges: residents read their own; admin/security read their estate's.
--          Admin creates charges (pending only, for people in their estate).
--          Nobody changes them from the browser: payment and cancellation are
--          done by server code.
-- ---------------------------------------------------------------------------
create policy charges_select_own on public.charges
  for select to authenticated
  using (user_id = auth.uid());

create policy charges_select_estate_staff on public.charges
  for select to authenticated
  using (
    estate_id = (select public.auth_user_estate())
    and (select public.auth_user_role()) in ('admin', 'security')
  );

create policy charges_insert_admin on public.charges
  for insert to authenticated
  with check (
    (select public.auth_user_role()) = 'admin'
    and estate_id = (select public.auth_user_estate())
    and status = 'pending'
    and exists (
      select 1 from public.profiles p
      where p.id = charges.user_id and p.estate_id = charges.estate_id
    )
  );

-- ---------------------------------------------------------------------------
-- payments / electricity_tokens: read-only from the browser. Only the server
-- (service role) ever writes them. This removes the old "USING (true)" holes.
-- ---------------------------------------------------------------------------
create policy payments_select_own on public.payments
  for select to authenticated
  using (user_id = auth.uid());

create policy payments_select_admin on public.payments
  for select to authenticated
  using (
    estate_id = (select public.auth_user_estate())
    and (select public.auth_user_role()) = 'admin'
  );

create policy electricity_tokens_select_own on public.electricity_tokens
  for select to authenticated
  using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- visitor_codes: residents create and see their own; security/admin of the
-- estate see them and mark them used at the gate.
-- ---------------------------------------------------------------------------
create policy visitor_codes_select_own on public.visitor_codes
  for select to authenticated
  using (user_id = auth.uid());

create policy visitor_codes_select_estate_staff on public.visitor_codes
  for select to authenticated
  using (
    estate_id = (select public.auth_user_estate())
    and (select public.auth_user_role()) in ('admin', 'security')
  );

create policy visitor_codes_insert_own on public.visitor_codes
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and estate_id = (select public.auth_user_estate())
  );

create policy visitor_codes_update_estate_staff on public.visitor_codes
  for update to authenticated
  using (
    estate_id = (select public.auth_user_estate())
    and (select public.auth_user_role()) in ('admin', 'security')
  )
  with check (
    estate_id = (select public.auth_user_estate())
    and (select public.auth_user_role()) in ('admin', 'security')
  );

-- ---------------------------------------------------------------------------
-- notifications: users read and mark-read their own. Security/admin may notify
-- people in their own estate (the gate scanner does this). The server writes
-- everything else with the service role.
-- ---------------------------------------------------------------------------
create policy notifications_select_own on public.notifications
  for select to authenticated
  using (user_id = auth.uid());

create policy notifications_update_own on public.notifications
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy notifications_insert_staff on public.notifications
  for insert to authenticated
  with check (
    (select public.auth_user_role()) in ('security', 'admin')
    and exists (
      select 1 from public.profiles p
      where p.id = notifications.user_id
        and p.estate_id = (select public.auth_user_estate())
    )
  );

commit;

-- ---------------------------------------------------------------------------
-- After running: confirm what is in place (read-only).
--   select tablename, policyname, cmd, roles from pg_policies
--   where schemaname = 'public' order by tablename, policyname;
-- Every policy should list {authenticated}, never {public}, and none should have
-- a qual of just 'true'.
-- ---------------------------------------------------------------------------
