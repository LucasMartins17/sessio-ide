begin;

create function sessio.session_valid(p_user uuid, p_auth uuid) returns boolean
language sql stable set search_path = pg_catalog as $$
  select exists (
    select 1 from auth.sessions s where s.id = p_auth and s.user_id = p_user
      and (s.not_after is null or s.not_after > statement_timestamp())
      and s.created_at > statement_timestamp() - interval '8 hours'
      and not exists (select 1 from sessio.revoked_sessions r where r.id = s.id)
  );
$$;
revoke execute on function sessio.session_valid(uuid, uuid) from public, anon, authenticated, service_role;

create function sessio.gate(p_user uuid, p_auth uuid) returns text
language sql stable set search_path = pg_catalog as $$
  select case
    when not sessio.session_valid(p_user, p_auth) then 'sign-in'
    when not exists (select 1 from sessio.execution_policy where accepting) then 'disabled'
    when not exists (select 1 from sessio.allowlist where user_id = p_user and enabled) then 'denied'
    else 'ready' end;
$$;
revoke execute on function sessio.gate(uuid, uuid) from public, anon, authenticated, service_role;

create function public.sessio_execution_access(p_user uuid, p_auth uuid) returns jsonb
language plpgsql security definer stable set search_path = pg_catalog as $$
declare
  v_state text := sessio.gate(p_user, p_auth);
  v_remaining integer;
begin
  if v_state = 'ready' then
    select greatest(0, coalesce(a.daily_limit, p.user_daily_limit) -
      (select count(*) from sessio.executions e where e.owner_id = p_user
        and e.reserved_at >= date_trunc('day', statement_timestamp(), 'UTC')))
    into v_remaining from sessio.execution_policy p cross join sessio.allowlist a where a.user_id = p_user;
  end if;
  return jsonb_build_object('state', v_state, 'remaining', v_remaining);
end;
$$;

create function public.sessio_open_workspace(p_user uuid, p_auth uuid, p_workspace uuid, p_seconds integer)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare
  v_state text;
  v_now timestamptz;
  v_workspace sessio.workspaces%rowtype;
begin
  perform 1 from sessio.execution_policy where singleton for update;
  v_state := sessio.gate(p_user, p_auth);
  if v_state <> 'ready' then return jsonb_build_object('state', v_state); end if;
  if p_seconds is null or p_seconds not between 1 and 28800 or p_workspace is null then
    return jsonb_build_object('state', 'invalid');
  end if;
  v_now := clock_timestamp();
  select * into v_workspace from sessio.workspaces where id = p_workspace;
  if not found then
    if (select count(*) from sessio.workspaces where owner_id = p_user
        and created_at > v_now - interval '1 hour') >= 32 then
      return jsonb_build_object('state', 'rate');
    end if;
    insert into sessio.profiles(user_id) values (p_user) on conflict do nothing;
    insert into sessio.workspaces(id, owner_id, auth_session_id, created_at, expires_at)
    values (p_workspace, p_user, p_auth, v_now, v_now + make_interval(secs => p_seconds))
    returning * into v_workspace;
  end if;
  if v_workspace.owner_id <> p_user or v_workspace.auth_session_id <> p_auth then
    return jsonb_build_object('state', 'missing');
  end if;
  if v_workspace.closed_at is not null or v_workspace.expires_at <= v_now then
    return jsonb_build_object('state', 'expired');
  end if;
  return jsonb_build_object('state', 'ready', 'expiresAt', v_workspace.expires_at);
end;
$$;

create function sessio.workspace_gate(p_user uuid, p_auth uuid, p_workspace uuid) returns text
language plpgsql stable set search_path = pg_catalog as $$
declare
  v_state text := sessio.gate(p_user, p_auth);
  v_workspace sessio.workspaces%rowtype;
begin
  if v_state <> 'ready' then return v_state; end if;
  select * into v_workspace from sessio.workspaces where id = p_workspace and owner_id = p_user and auth_session_id = p_auth;
  if not found then return 'missing'; end if;
  if v_workspace.closed_at is not null or v_workspace.expires_at <= statement_timestamp() then return 'expired'; end if;
  return 'ready';
end;
$$;
revoke execute on function sessio.workspace_gate(uuid, uuid, uuid) from public, anon, authenticated, service_role;

create function public.sessio_check_workspace(p_user uuid, p_auth uuid, p_workspace uuid)
returns text language sql security definer stable set search_path = pg_catalog as $$
  select sessio.workspace_gate(p_user, p_auth, p_workspace);
$$;

create function public.sessio_reserve_execution(p_user uuid, p_auth uuid, p_workspace uuid, p_request uuid, p_runtime text)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare
  v_policy sessio.execution_policy%rowtype;
  v_allow sessio.allowlist%rowtype;
  v_state text;
  v_now timestamptz;
  v_daily integer;
  v_id uuid;
begin
  -- The singleton row serializes admission across function instances and policy edits.
  select * into strict v_policy from sessio.execution_policy where singleton for update;
  v_state := sessio.workspace_gate(p_user, p_auth, p_workspace);
  if v_state <> 'ready' then return jsonb_build_object('state', v_state); end if;
  if p_request is null or p_runtime is null or p_runtime not in ('node', 'python') then
    return jsonb_build_object('state', 'invalid');
  end if;
  if exists (select 1 from sessio.executions where owner_id = p_user and request_id = p_request) then
    return jsonb_build_object('state', 'duplicate');
  end if;
  v_now := clock_timestamp();
  select * into strict v_allow from sessio.allowlist where user_id = p_user and enabled;
  v_daily := coalesce(v_allow.daily_limit, v_policy.user_daily_limit);
  if (select count(*) from sessio.executions where owner_id = p_user
      and reserved_at >= date_trunc('day', v_now, 'UTC')) >= v_daily then
    return jsonb_build_object('state', 'user-quota');
  end if;
  if (select count(*) from sessio.executions where reserved_at >= date_trunc('day', v_now, 'UTC')) >= v_policy.global_daily_limit then
    return jsonb_build_object('state', 'global-quota');
  end if;
  if (select coalesce(sum(reserved_seconds), 0) from sessio.executions
      where reserved_at >= date_trunc('month', v_now, 'UTC')) + 45 >
      v_policy.monthly_sandbox_seconds * (100 - v_policy.monthly_safety_percent)::bigint / 100 then
    return jsonb_build_object('state', 'monthly-quota');
  end if;
  if (select count(*) from sessio.executions where reserved_at > v_now - interval '1 minute') >= v_policy.starts_per_minute then
    return jsonb_build_object('state', 'rate');
  end if;
  if (select count(*) from sessio.executions where owner_id = p_user and not cleanup_confirmed and lease_until > v_now)
      >= coalesce(v_allow.concurrency_limit, v_policy.user_concurrency)
    or (select count(*) from sessio.executions where not cleanup_confirmed and lease_until > v_now) >= v_policy.global_concurrency then
    return jsonb_build_object('state', 'busy');
  end if;
  insert into sessio.executions(request_id, owner_id, workspace_id, runtime, reserved_at, dispatch_until, lease_until, reserved_seconds)
    values (p_request, p_user, p_workspace, p_runtime, v_now, v_now + interval '12 seconds', v_now + interval '90 seconds', 45)
    returning id into v_id;
  return jsonb_build_object('state', 'ready', 'job', v_id);
end;
$$;

create function public.sessio_dispatch_execution(p_job uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog as $$
declare
  v_job sessio.executions%rowtype;
  v_workspace sessio.workspaces%rowtype;
  v_now timestamptz;
begin
  perform 1 from sessio.execution_policy where singleton for update;
  select * into v_job from sessio.executions where id = p_job for update;
  v_now := clock_timestamp();
  if not found or v_job.dispatched_at is not null or v_job.finished_at is not null
    or v_job.cancelled_at is not null or v_job.dispatch_until <= v_now then return null; end if;
  select * into v_workspace from sessio.workspaces where id = v_job.workspace_id;
  if not found or v_workspace.expires_at <= v_now or
    sessio.workspace_gate(v_job.owner_id, v_workspace.auth_session_id, v_workspace.id) <> 'ready' then return null; end if;
  update sessio.executions set dispatched_at = v_now where id = p_job;
  return jsonb_build_object('dispatchUntil', v_job.dispatch_until, 'expiresAt', v_workspace.expires_at);
end;
$$;

create function public.sessio_execution_active(p_job uuid) returns boolean
language sql security definer stable set search_path = pg_catalog as $$
  select exists (
    select 1 from sessio.executions e join sessio.workspaces w on w.id = e.workspace_id
    where e.id = p_job and e.dispatched_at is not null and e.finished_at is null
      and e.cancelled_at is null and e.lease_until > statement_timestamp()
      and sessio.workspace_gate(e.owner_id, w.auth_session_id, w.id) = 'ready'
  );
$$;

create function public.sessio_cancel_execution(p_user uuid, p_auth uuid, p_workspace uuid, p_request uuid)
returns boolean language sql security definer set search_path = pg_catalog as $$
  with stopped as (
    update sessio.executions e set cancelled_at = coalesce(e.cancelled_at, clock_timestamp())
    from sessio.workspaces w where e.workspace_id = w.id and w.id = p_workspace
      and w.owner_id = p_user and w.auth_session_id = p_auth and e.request_id = p_request
      and e.finished_at is null returning e.id
  ) select exists (select 1 from stopped);
$$;

create function public.sessio_close_workspace(p_user uuid, p_auth uuid, p_workspace uuid)
returns void language plpgsql security definer set search_path = pg_catalog as $$
begin
  perform 1 from sessio.execution_policy where singleton for update;
  update sessio.workspaces set closed_at = clock_timestamp()
    where owner_id = p_user and auth_session_id = p_auth and closed_at is null
      and id = p_workspace;
end;
$$;

create function public.sessio_revoke_auth_session(p_user uuid, p_auth uuid)
returns void language plpgsql security definer set search_path = pg_catalog as $$
begin
  perform 1 from sessio.execution_policy where singleton for update;
  insert into sessio.revoked_sessions(id, owner_id, revoked_at)
    select id, user_id, clock_timestamp() from auth.sessions where id = p_auth and user_id = p_user
    on conflict do nothing;
  update sessio.workspaces set closed_at = clock_timestamp()
    where owner_id = p_user and auth_session_id = p_auth and closed_at is null;
end;
$$;

create function public.sessio_finish_execution(p_job uuid, p_outcome text, p_clean boolean)
returns void language sql security definer set search_path = pg_catalog as $$
  update sessio.executions set finished_at = clock_timestamp(), outcome = p_outcome,
    cleanup_confirmed = p_clean or dispatched_at is null
    where id = p_job and finished_at is null;
$$;

create function public.sessio_reconcile_executions() returns setof uuid
language plpgsql security definer set search_path = pg_catalog as $$
begin
  update sessio.executions set finished_at = clock_timestamp(), outcome = 'orphaned',
    cleanup_confirmed = dispatched_at is null
    where finished_at is null and lease_until <= statement_timestamp();
  delete from sessio.workspaces where expires_at < statement_timestamp() - interval '1 day';
  delete from sessio.revoked_sessions where revoked_at < statement_timestamp() - interval '1 day';
  delete from sessio.executions where reserved_at < statement_timestamp() - interval '32 days';
  return query
    with pending as (
      select id from sessio.executions where not cleanup_confirmed and lease_until <= statement_timestamp()
        and (reconcile_after is null or reconcile_after <= statement_timestamp())
        order by reserved_at limit 50 for update skip locked
    )
    update sessio.executions e set reconcile_after = statement_timestamp() + interval '1 hour'
      from pending where e.id = pending.id returning e.id;
end;
$$;

create function public.sessio_confirm_cleanup(p_job uuid) returns void
language sql security definer set search_path = pg_catalog as $$
  update sessio.executions set cleanup_confirmed = true
    where id = p_job and lease_until <= statement_timestamp();
$$;

do $$
declare v_function regprocedure;
begin
  for v_function in
    select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in (
      'sessio_execution_access', 'sessio_open_workspace', 'sessio_check_workspace', 'sessio_reserve_execution',
      'sessio_dispatch_execution', 'sessio_execution_active', 'sessio_cancel_execution', 'sessio_close_workspace',
      'sessio_revoke_auth_session',
      'sessio_finish_execution', 'sessio_reconcile_executions', 'sessio_confirm_cleanup'
    )
  loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_function);
    execute format('grant execute on function %s to service_role', v_function);
  end loop;
end;
$$;

commit;
