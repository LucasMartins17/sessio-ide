begin;

create schema sessio;
revoke all on schema sessio from public, anon, authenticated, service_role;
grant usage on schema sessio to authenticated;

create table sessio.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table sessio.allowlist (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default true,
  daily_limit integer check (daily_limit between 1 and 1000),
  concurrency_limit integer check (concurrency_limit between 1 and 10)
);

create table sessio.execution_policy (
  singleton boolean primary key default true check (singleton),
  accepting boolean not null default false,
  user_daily_limit integer not null default 20 check (user_daily_limit between 1 and 1000),
  global_daily_limit integer not null default 100 check (global_daily_limit between 1 and 10000),
  user_concurrency integer not null default 1 check (user_concurrency between 1 and 10),
  global_concurrency integer not null default 2 check (global_concurrency between 1 and 10),
  starts_per_minute integer not null default 10 check (starts_per_minute between 1 and 20),
  monthly_sandbox_seconds integer not null default 18000 check (monthly_sandbox_seconds between 45 and 2678400),
  monthly_safety_percent integer not null default 20 check (monthly_safety_percent between 0 and 90)
);
insert into sessio.execution_policy default values;

create table sessio.workspaces (
  id uuid primary key,
  owner_id uuid not null references sessio.profiles(user_id) on delete cascade,
  auth_session_id uuid not null,
  created_at timestamptz not null,
  expires_at timestamptz not null,
  closed_at timestamptz,
  check (expires_at > created_at and expires_at <= created_at + interval '8 hours')
);
create index workspaces_owner_created_idx on sessio.workspaces(owner_id, created_at desc);
create index workspaces_auth_session_idx on sessio.workspaces(auth_session_id, owner_id);

create table sessio.revoked_sessions (
  id uuid primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  revoked_at timestamptz not null
);
create index revoked_sessions_at_idx on sessio.revoked_sessions(revoked_at);

create table sessio.executions (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null,
  owner_id uuid references sessio.profiles(user_id) on delete set null,
  workspace_id uuid references sessio.workspaces(id) on delete set null,
  runtime text not null check (runtime in ('node', 'python')),
  reserved_at timestamptz not null,
  dispatch_until timestamptz not null,
  lease_until timestamptz not null,
  reserved_seconds integer not null check (reserved_seconds = 45),
  dispatched_at timestamptz,
  cancelled_at timestamptz,
  finished_at timestamptz,
  outcome text check (outcome in ('succeeded', 'failed', 'compile-error', 'timeout', 'cancelled', 'provider-error', 'orphaned')),
  cleanup_confirmed boolean not null default false,
  reconcile_after timestamptz,
  unique (owner_id, request_id),
  check (dispatch_until > reserved_at and lease_until > dispatch_until)
);
create index executions_reserved_idx on sessio.executions(reserved_at);
create index executions_owner_reserved_idx on sessio.executions(owner_id, reserved_at);
create index executions_workspace_idx on sessio.executions(workspace_id);
create index executions_lease_idx on sessio.executions(lease_until) where not cleanup_confirmed;

alter table sessio.profiles enable row level security;
alter table sessio.allowlist enable row level security;
alter table sessio.execution_policy enable row level security;
alter table sessio.workspaces enable row level security;
alter table sessio.revoked_sessions enable row level security;
alter table sessio.executions enable row level security;

create policy profile_owner_read on sessio.profiles for select to authenticated using ((select auth.uid()) = user_id);
create policy workspace_owner_read on sessio.workspaces for select to authenticated using ((select auth.uid()) = owner_id);
create policy execution_owner_read on sessio.executions for select to authenticated using ((select auth.uid()) = owner_id);

grant select on sessio.profiles to authenticated;
grant select (id, owner_id, created_at, expires_at, closed_at) on sessio.workspaces to authenticated;
grant select (request_id, workspace_id, owner_id, runtime, reserved_at, finished_at, outcome, cleanup_confirmed)
  on sessio.executions to authenticated;

commit;
