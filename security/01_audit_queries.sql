-- ============================================================================
-- 01_audit_queries.sql  —  READ-ONLY. Safe to run. Changes nothing.
--
-- Run each query separately in the Supabase SQL Editor and keep the results.
-- Query 2 doubles as a BACKUP of your current policies before you run
-- 03_rls_policies.sql, which replaces them.
-- ============================================================================


-- 1) Is row level security switched on for each table?
--    rls_enabled should be TRUE for every table below.
select c.relname as table_name,
       c.relrowsecurity as rls_enabled,
       c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
order by c.relname;


-- 2) Every policy that exists today (SAVE THIS OUTPUT — it is your backup).
--    Look for rows where qual = 'true' and roles = '{public}': those are open
--    to everyone, including people who are not logged in.
select tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
order by tablename, policyname;


-- 3) Can the PUBLIC anon key (the one shipped in the browser) touch your tables?
--    Any TRUE in these columns means a person with no account can do that
--    action, subject only to the policies above.
select t.table_name,
       has_table_privilege('anon', format('public.%I', t.table_name), 'select') as anon_select,
       has_table_privilege('anon', format('public.%I', t.table_name), 'insert') as anon_insert,
       has_table_privilege('anon', format('public.%I', t.table_name), 'update') as anon_update,
       has_table_privilege('anon', format('public.%I', t.table_name), 'delete') as anon_delete
from information_schema.tables t
where t.table_schema = 'public' and t.table_type = 'BASE TABLE'
order by t.table_name;


-- 4) Anything that runs automatically when a user is created or changed in auth.
--    Important: if one of these copies "role" from user metadata into profiles,
--    anyone who can call the public sign-up endpoint could make themselves an
--    admin. Send me the output of both parts.
select event_object_table as table_name, trigger_name, action_timing, event_manipulation, action_statement
from information_schema.triggers
where event_object_schema = 'auth'
order by trigger_name;

select p.proname as function_name, pg_get_functiondef(p.oid) as definition
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and (p.proname ilike '%new_user%' or p.proname ilike '%profile%' or p.proname ilike '%handle%');


-- 5) Who holds which role? (There should be very few admins/superadmins, and
--    you should recognise every one of them.)
select role, count(*) as users from public.profiles group by role order by role;

select id, email, full_name, role, estate_id, created_at
from public.profiles
where role in ('admin', 'superadmin')
order by role, created_at;


-- 6) Data problems that would block the hardening scripts.
--    Both queries should return ZERO rows.
select reference, count(*) from public.payments group by reference having count(*) > 1;
select estate_id, count(*) from public.estate_wallets group by estate_id having count(*) > 1;


-- 7) Payments that were taken but could not be matched (should be empty before
--    the fix; after the fix these appear with status 'needs_review').
select status, count(*) as payments, coalesce(sum(amount), 0) as total
from public.payments
group by status
order by status;


-- 8) Actual column names/types of the tables the scripts rely on, so I can
--    confirm they match what the code assumes.
select table_name, column_name, data_type, is_nullable
from information_schema.columns
where table_schema = 'public'
  and table_name in ('profiles', 'estates', 'charges', 'payments', 'notifications',
                     'electricity_tokens', 'visitor_codes', 'estate_wallets', 'platform_earnings')
order by table_name, ordinal_position;
