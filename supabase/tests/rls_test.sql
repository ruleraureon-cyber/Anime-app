-- Row-level security checks. Run against a database with the migration applied (see docs/SETUP.md).
-- Every check raises an exception on failure; a clean run prints "ALL RLS CHECKS PASSED".
\set ON_ERROR_STOP 1
\set QUIET 1
\pset tuples_only on
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@test'), ('22222222-2222-2222-2222-222222222222', 'b@test'), ('33333333-3333-3333-3333-333333333333', 'admin@test');
update public.profiles set role = 'admin' where id = '33333333-3333-3333-3333-333333333333';

create or replace function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', uid, false);
  execute 'set role authenticated';
end $$;
create or replace function pg_temp.check(ok boolean, what text) returns void language plpgsql as $$
begin
  if not ok then raise exception 'RLS CHECK FAILED: %', what; end if;
  raise notice 'ok: %', what;
end $$;

-- User A writes their data.
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
insert into public.reflections (id, user_id, date, prompt, text) values ('r1', '11111111-1111-1111-1111-111111111111', current_date, 'p', 'private thought');
insert into public.daily_tasks (user_id, date, task_id, status) values ('11111111-1111-1111-1111-111111111111', current_date, 'habit:sleep-8h', 'done');
insert into public.progress_photos (id, user_id, date, storage_path) values ('p1', '11111111-1111-1111-1111-111111111111', current_date, '11111111-1111-1111-1111-111111111111/p1.jpg');
insert into storage.objects (bucket_id, name) values ('progress-photos', '11111111-1111-1111-1111-111111111111/p1.jpg');
select pg_temp.check((select count(*) from public.reflections) = 1, 'owner reads own reflection');
select pg_temp.check((select count(*) from public.habit_logs) = 1, 'habit_logs view shows own habits');
select pg_temp.check((public.export_my_data() -> 'reflections' -> 0 ->> 'text') = 'private thought', 'export_my_data returns own data');
select pg_temp.check((select count(*) from public.characters) = 17, 'published content readable');

do $$ begin
  insert into public.reflections (id, user_id, date, prompt, text) values ('r2', '22222222-2222-2222-2222-222222222222', current_date, 'p', 'x');
  raise exception 'RLS CHECK FAILED: wrote a row for another user';
exception when insufficient_privilege then raise notice 'ok: cannot write rows for another user'; end $$;
do $$ begin
  update public.profiles set role = 'admin' where id = auth.uid();
  raise exception 'RLS CHECK FAILED: user promoted themselves';
exception when raise_exception then
  if sqlerrm like 'RLS CHECK FAILED%' then raise; end if;
  raise notice 'ok: user cannot change own role';
end $$;
do $$ begin
  insert into storage.objects (bucket_id, name) values ('progress-photos', '22222222-2222-2222-2222-222222222222/x.jpg');
  raise exception 'RLS CHECK FAILED: uploaded into another user''s photo folder';
exception when insufficient_privilege then raise notice 'ok: cannot upload into another user''s photo folder'; end $$;
do $$ begin
  insert into public.subscriptions (user_id, provider, status) values (auth.uid(), 'revenuecat', 'active');
  raise exception 'RLS CHECK FAILED: user granted themselves premium';
exception when insufficient_privilege then raise notice 'ok: user cannot grant themselves premium'; end $$;
do $$ begin
  update public.characters set name = 'hacked' where id = 'levi';
  if found then raise exception 'RLS CHECK FAILED: user edited content'; end if;
  raise notice 'ok: regular user cannot edit content';
end $$;
reset role;

-- User B sees nothing of A's.
select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
select pg_temp.check((select count(*) from public.reflections) = 0, 'other user cannot read reflections');
select pg_temp.check((select count(*) from public.daily_tasks) = 0, 'other user cannot read tasks');
select pg_temp.check((select count(*) from public.progress_photos) = 0, 'other user cannot read photo rows');
select pg_temp.check((select count(*) from storage.objects) = 0, 'other user cannot read photo files');
select pg_temp.check((select count(*) from public.profiles) = 1, 'other user sees only own profile');
reset role;

-- Admin: can manage content, cannot read private user content.
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
do $$ begin
  update public.faq_answers set answer = answer where question_id = (select id from public.faq_questions limit 1);
  if not found then raise exception 'RLS CHECK FAILED: admin could not edit FAQ'; end if;
  raise notice 'ok: admin can edit FAQ';
end $$;
select pg_temp.check((select count(*) from public.reflections) = 0, 'admin cannot read reflections');
select pg_temp.check((select count(*) from public.progress_photos) = 0, 'admin cannot read progress photos');
select pg_temp.check((select count(*) from storage.objects where bucket_id = 'progress-photos') = 0, 'admin cannot read photo files');
select pg_temp.check((select count(*) from public.ai_messages) = 0, 'admin cannot read AI conversations');
reset role;

-- Account deletion cascades.
delete from auth.users where id = '11111111-1111-1111-1111-111111111111';
select pg_temp.check((select count(*) from public.reflections) = 0 and (select count(*) from public.daily_tasks) = 0
  and (select count(*) from public.profiles where id = '11111111-1111-1111-1111-111111111111') = 0, 'account deletion removes all rows');
\echo ALL RLS CHECKS PASSED
