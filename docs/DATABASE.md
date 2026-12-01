# Execution database

For a fresh dedicated project, apply `supabase/migrations/20261201000100_execution_state.sql` followed by `supabase/migrations/20261201000200_execution_admission.sql`. The first creates the private schema and RLS policies. The second defines transactional, server-only admission and cleanup functions. Keep database access and SQL Editor access restricted to project operators.

Use the current Supabase CLI from an authorized machine. Run `supabase init` if the checkout lacks `supabase/config.toml`, authenticate in the terminal, and link only the dedicated project. Inspect the target and both filenames in the dry run before applying.

```sh
supabase link --project-ref <dedicated-project-ref>
supabase db push --remote --dry-run
supabase db push --remote
supabase migration list --remote
```

Use SQL Editor for operator actions such as changing the allowlist and execution switch. Applying schema files there bypasses the CLI migration history. [Deploy database migrations](https://supabase.com/docs/guides/deployment/database-migrations)

| Table | Data |
| --- | --- |
| `sessio.profiles` | Auth UUID and creation time for users who open an authorized workspace |
| `sessio.workspaces` | Opaque tab ID, owner UUID, Auth session ID, timestamps, and closure state |
| `sessio.revoked_sessions` | Temporary Auth session revocation markers |
| `sessio.allowlist` | Explicit approvals and optional per-user daily and concurrency overrides |
| `sessio.execution_policy` | Global switch and default admission, concurrency, and budget settings |
| `sessio.executions` | Idempotency key, generated job ID, owner and workspace references, runtime, reservation, lease, outcome, and cleanup state |

The singleton policy row serializes admission across Function instances. Within the lock, PostgreSQL rechecks the Auth session, allowlist, and workspace; rejects duplicate request UUIDs for that owner; checks UTC daily, monthly and rolling-minute limits; and counts active leases. Each accepted reservation consumes one daily run and 45 seconds of monthly budget. Charges remain reserved on failure, cancellation, or uncertain allocation. Repeating an accepted request ID returns a conflict. The original streamed output is available in its tab and is never replayed from the database.

The same policy lock protects single dispatch, workspace closure and app session revocation. A reservation can dispatch for 12 seconds. Concurrency is held until confirmed cleanup or its 90-second lease deadline. A Sandbox creation can only start in the dispatch window and has a nonextendable 45-second provider timeout. A running request polls database authorization and cancellation approximately once per second. Storage failures stop admission and abort the running request when the poll fails. See the [Production Execution guide](PRODUCTION-EXECUTION.md).

## Reconcile an existing remote ledger

The original hosted beta migrations were applied through a connector that assigned remote versions. The read-only Phase 04.1 check confirmed these entries in the production migration history.

| Remote version | Migration name | Corresponding local file |
| --- | --- | --- |
| `20261201115238` | `execution_state` | [20261201000100_execution_state.sql](../supabase/migrations/20261201000100_execution_state.sql) |
| `20261201115250` | `execution_admission` | [20261201000200_execution_admission.sql](../supabase/migrations/20261201000200_execution_admission.sql) |

Before a future production migration, have an authorized operator run `supabase migration list --remote` and inspect the migration names and statements, where available, in `supabase_migrations.schema_migrations`. Compare the deployed schema, constraints, RLS policies, function definitions and grants with the two local files. Preserve a copy of the ledger before making changes.

If both remote versions are equivalent and this is the only deployed ledger using these files, use the remote timestamps for the corresponding local files. Keep the SQL intact and update references. Check each other environment that consumes the files before renaming. To retain the canonical local timestamps across environments, an authorized operator can instead use `supabase migration repair` to mark the duplicate remote versions `reverted` and the verified local versions `applied`. Repair updates the ledger only. Finish both operations in the same maintenance window before anyone pushes migrations. Keep a record of the old versions and repair commands for recovery. The applied SQL must never be replayed to resolve a version mismatch. Stop and investigate any schema differences first. Verify the result with `supabase migration list --remote` and `supabase db push --remote --dry-run` before any future push. [Supabase migration history and repair](https://supabase.com/docs/guides/deployment/database-migrations)

## Approve the project owner

Sign in once using the owner's GitHub account while remote execution is disabled. In **Authentication → Users**, identify the account by the verified GitHub identity and copy its Supabase user UUID. An operator can use SQL Editor to confirm the linked provider identity and add the UUID.

```sql
select user_id, provider_id from auth.identities
where provider = 'github' and user_id = '<owner-auth-uuid>'::uuid;

insert into sessio.allowlist (user_id)
values ('<owner-auth-uuid>'::uuid)
on conflict (user_id) do update set enabled = true;
```

To revoke a user and stop their admitted jobs on the next authorization check, set `enabled = false` for that UUID. Keep `execution_policy.accepting = false` until the release checks pass. Each allowlist override replaces a single user's corresponding default. Global ceilings still apply.

## Verify privileges and retention

```sql
select tablename, rowsecurity
from pg_tables where schemaname = 'sessio' order by tablename;

select has_function_privilege('anon',
  'public.sessio_reserve_execution(uuid,uuid,uuid,uuid,text)', 'execute') as anon_can_reserve,
  has_function_privilege('authenticated',
  'public.sessio_reserve_execution(uuid,uuid,uuid,uuid,text)', 'execute') as user_can_reserve,
  has_function_privilege('service_role',
  'public.sessio_reserve_execution(uuid,uuid,uuid,uuid,text)', 'execute') as server_can_reserve;
```

Expect RLS on all six tables and reserve privileges of false, false, true. Owner read policies expose selected columns only. Authenticated accounts have no write privileges or direct access to quotas, technical job timing, Auth session IDs, or allowlist entries. Fixed-search-path security-definer functions are executable only by the server role. The database never receives source, file paths, contents, stdout, stderr, GitHub tokens, or terminal history.

The reconciliation route marks abandoned jobs, looks up any uncertain Sandbox by its derived name without resuming it, requests deletion, and records confirmation. A successful daily sweep removes workspaces expired for at least one day, revocation markers at least one day old, and execution records at least 32 days old. Keeping execution records through the entire UTC calendar month preserves the reservation ledger, including records whose owner has been deleted. Profiles and approvals remain until removal or deletion of the Auth user. If the scheduled sweep is missed, run the same protected job as described in [Production Execution](PRODUCTION-EXECUTION.md). Provider retention and database backups follow the corresponding service policies.

## Local PostgreSQL verification

On a disposable plain PostgreSQL instance, apply `tests/database/supabase-roles.sql` first, then both migrations and `tests/database/execution.sql` with `psql -v ON_ERROR_STOP=1`. The bootstrap defines the Auth tables and roles needed for this test. The assertions exercise real PostgreSQL, including SQL privileges, RLS, expiry, revocation, idempotency, quotas and cleanup. Hosted Auth and execution observations are recorded in [Published verification](PRODUCTION-EXECUTION.md#published-verification).

The Phase 04.1 audit passed these assertions on PostgreSQL 18.1. Parallel transactions admitted one reservation for an identical per-user request ID and rejected the duplicate. With one slot occupied, two other users reserved concurrently. One obtained the remaining slot and one received the busy response.
