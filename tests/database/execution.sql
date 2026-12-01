-- Run as the database owner against a disposable database after applying both migrations.
begin;
set local plpgsql.check_asserts = on;

do $$
declare
  a uuid := 'a0000000-0000-4000-8000-000000000001';
  b uuid := 'a0000000-0000-4000-8000-000000000002';
  c uuid := 'a0000000-0000-4000-8000-000000000003';
  sa uuid := gen_random_uuid();
  sa_other uuid := gen_random_uuid();
  sb uuid := gen_random_uuid();
  sc uuid := gen_random_uuid();
  wa uuid := gen_random_uuid();
  wa_other uuid := gen_random_uuid();
  wb uuid := gen_random_uuid();
  wc uuid := gen_random_uuid();
  ra uuid := gen_random_uuid();
  ja uuid;
  jb uuid;
  orphan uuid;
begin
  insert into auth.users(id) values (a), (b), (c);
  insert into auth.sessions(id, user_id, created_at) values
    (sa, a, now()), (sa_other, a, now()), (sb, b, now()), (sc, c, now());
  assert public.sessio_execution_access(a, sa)->>'state' = 'disabled';
  update sessio.execution_policy set accepting = true;
  assert public.sessio_open_workspace(a, sa, wa, 900)->>'state' = 'denied';
  insert into sessio.allowlist(user_id) values (a), (b), (c);
  assert public.sessio_open_workspace(a, sa, wa, 28801)->>'state' = 'invalid';
  assert public.sessio_open_workspace(a, sa, wa, 900)->>'state' = 'ready';
  assert public.sessio_open_workspace(a, sa_other, wa_other, 900)->>'state' = 'ready';
  assert public.sessio_open_workspace(a, sa, wa, 480) = public.sessio_open_workspace(a, sa, wa, 900);
  assert public.sessio_open_workspace(b, sb, wa, 900)->>'state' = 'missing';
  assert public.sessio_open_workspace(b, sb, wb, 900)->>'state' = 'ready';
  assert public.sessio_open_workspace(c, sc, wc, 900)->>'state' = 'ready';
  assert public.sessio_check_workspace(a, sa_other, wa) = 'missing';
  assert public.sessio_check_workspace(b, sb, wa) = 'missing';
  assert public.sessio_reserve_execution(b, sb, wa, ra, 'node')->>'state' = 'missing';
  assert public.sessio_reserve_execution(a, sa, wa, ra, 'java')->>'state' = 'invalid';

  ja := (public.sessio_reserve_execution(a, sa, wa, ra, 'node')->>'job')::uuid;
  assert ja is not null;
  assert public.sessio_execution_access(a, sa)->>'remaining' = '19';
  assert public.sessio_reserve_execution(a, sa, wa, ra, 'node')->>'state' = 'duplicate';
  assert public.sessio_reserve_execution(a, sa, wa, gen_random_uuid(), 'node')->>'state' = 'busy';
  jb := (public.sessio_reserve_execution(b, sb, wb, gen_random_uuid(), 'python')->>'job')::uuid;
  assert jb is not null;
  assert public.sessio_reserve_execution(c, sc, wc, gen_random_uuid(), 'node')->>'state' = 'busy';
  assert not public.sessio_cancel_execution(b, sb, wa, ra);
  assert not public.sessio_cancel_execution(a, sa_other, wa, ra);
  assert public.sessio_dispatch_execution(ja) is not null;
  assert public.sessio_dispatch_execution(ja) is null;
  assert public.sessio_execution_active(ja);
  assert public.sessio_cancel_execution(a, sa, wa, ra);
  assert not public.sessio_execution_active(ja);
  perform public.sessio_finish_execution(ja, 'cancelled', false);
  assert public.sessio_reserve_execution(a, sa, wa, gen_random_uuid(), 'node')->>'state' = 'busy';
  assert public.sessio_dispatch_execution(jb) is not null;
  update sessio.execution_policy set accepting = false;
  assert not public.sessio_execution_active(jb);
  update sessio.execution_policy set accepting = true, user_daily_limit = 1;
  assert public.sessio_reserve_execution(a, sa, wa, gen_random_uuid(), 'node')->>'state' = 'user-quota';
  update sessio.execution_policy set user_daily_limit = 20, global_daily_limit = 2;
  assert public.sessio_reserve_execution(c, sc, wc, gen_random_uuid(), 'node')->>'state' = 'global-quota';
  update sessio.execution_policy set global_daily_limit = 100, monthly_sandbox_seconds = 120, monthly_safety_percent = 20;
  assert public.sessio_reserve_execution(c, sc, wc, gen_random_uuid(), 'node')->>'state' = 'monthly-quota';
  update sessio.execution_policy set monthly_sandbox_seconds = 18000, starts_per_minute = 2;
  assert public.sessio_reserve_execution(c, sc, wc, gen_random_uuid(), 'node')->>'state' = 'rate';
  update sessio.execution_policy set starts_per_minute = 10;
  perform public.sessio_close_workspace(b, sb, wb);
  assert not public.sessio_execution_active(jb);
  assert public.sessio_check_workspace(b, sb, wb) = 'expired';
  perform public.sessio_finish_execution(jb, 'cancelled', true);
  assert public.sessio_check_workspace(a, sa, wa) = 'ready';
  update auth.sessions set not_after = now() - interval '1 second' where id = sa;
  assert public.sessio_check_workspace(a, sa, wa) = 'sign-in';
  update auth.sessions set created_at = now() - interval '9 hours' where id = sc;
  assert public.sessio_reserve_execution(c, sc, wc, gen_random_uuid(), 'node')->>'state' = 'sign-in';
  update auth.sessions set created_at = now() where id = sc;
  update sessio.workspaces set created_at = now() - interval '2 minutes', expires_at = now() - interval '1 minute' where id = wc;
  assert public.sessio_check_workspace(c, sc, wc) = 'expired';
  update sessio.workspaces set expires_at = now() + interval '1 minute' where id = wc;

  orphan := (public.sessio_reserve_execution(c, sc, wc, gen_random_uuid(), 'python')->>'job')::uuid;
  assert public.sessio_dispatch_execution(orphan) is not null;
  update sessio.executions set reserved_at = now() - interval '2 minutes', dispatch_until = now() - interval '90 seconds',
    lease_until = now() - interval '1 second' where id in (orphan, ja);
  assert (select count(*) from public.sessio_reconcile_executions()) = 2;
  assert (select outcome from sessio.executions where id = orphan) = 'orphaned';
  assert (select count(*) from public.sessio_reconcile_executions()) = 0;
  perform public.sessio_confirm_cleanup(ja);
  assert (select cleanup_confirmed from sessio.executions where id = ja);
  perform public.sessio_revoke_auth_session(a, sa_other);
  assert public.sessio_check_workspace(a, sa_other, wa_other) = 'sign-in';
  assert (select closed_at is not null from sessio.workspaces where id = wa_other);
  delete from auth.sessions where id = sc;
  assert public.sessio_check_workspace(c, sc, wc) = 'sign-in';
end;
$$;

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-000000000001', true);
do $$
begin
  assert (select count(*) from pg_tables where schemaname = 'sessio' and rowsecurity) = 6;
  assert not has_schema_privilege('anon', 'sessio', 'usage');
  assert not has_schema_privilege('service_role', 'sessio', 'usage');
  assert (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname like 'sessio\_%' and p.prosecdef
      and p.proconfig @> array['search_path=pg_catalog']
      and not has_function_privilege('anon', p.oid, 'execute')
      and not has_function_privilege('authenticated', p.oid, 'execute')
      and has_function_privilege('service_role', p.oid, 'execute')) = 12;
  assert (select count(id) from sessio.workspaces) = 2;
  assert (select count(request_id) from sessio.executions) = 1;
  assert (select count(*) from sessio.profiles) = 1;
  assert not has_table_privilege(current_user, 'sessio.allowlist', 'select');
  assert not has_table_privilege(current_user, 'sessio.execution_policy', 'update');
  assert not has_column_privilege(current_user, 'sessio.workspaces', 'auth_session_id', 'select');
  assert not has_function_privilege(current_user, 'public.sessio_open_workspace(uuid, uuid, uuid, integer)', 'execute');
  assert not has_function_privilege('anon', 'public.sessio_reconcile_executions()', 'execute');
  assert has_function_privilege('service_role', 'public.sessio_reserve_execution(uuid, uuid, uuid, uuid, text)', 'execute');
end;
$$;
rollback;
