# GlobalSystem AI Cloud Orders — Shadow Parity & Live DB Audit Report

Date: 2026-12-25 (read-only audit on `de3-netcup`, zero row data / zero PII / zero secrets)
Target container: `globalsystem-ai-cloud-postgres-1` (`127.0.0.1:55432->5432/tcp`)
Primary database: `globalsystem_cloud_dev`
Runtime unit: `globalsystem-ai-cloud-orders.service` (`pg-boss` `12.38.1`, `supervise: false, schedule: false`)
Contract gate: `ai_cloud_orders_shadow_contract_gate.elf` (` B`, sha256 ``, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)

## 1. Live PostgreSQL Environment & Auth Policy

- Version: `PostgreSQL 16.16 on x86_64-pc-linux-musl` (Alpine 15.2.0, 64-bit)
- `password_encryption`: `scram-sha-256`
- `listen_addresses`: `*`, `port`: `5432`, `max_connections`: `100`
- `server_encoding`: `UTF8`, `standard_conforming_strings`: `on`, `DateStyle`: `ISO, MDY`, `TimeZone`: `UTC`
- `pg_hba_file_rules` (anonymized):
  - lines 117/119/121/124/125/126: `local` and container-loopback `127.0.0.1/::1` = `trust`
  - line 128: `host all all scram-sha-256` — host-side `127.0.0.1:55432` arrives via Docker bridge and **requires SCRAM-SHA-256** (matches `pg-wire-pure-gs` `75843d2d`).

## 2. Live `pg-boss` Schema (`cloud_jobs`, version `46`, `pg-boss 12.38.1`)

- Schema name: `cloud_jobs` (NOT default `pgboss`).
- Tables (13): `bam`, `instance`, `job` (partitioned), `job_common` (DEFAULT partition, 44,737 live completed tuples), `job_dependency`, `queue`, `queue_stats` (partitioned), `queue_stats_20261108`, `queue_stats_20261109`, `schedule`, `subscription`, `version`, `warning`.
- No `archive` table (removed in pg-boss v12; retained in `job_common` until `deletion_seconds`).
- `cloud_jobs.version`: `version=46`, `cron_on`, `bam_on`, `flow_on`, `reindex_on` non-null; `monitor_backoff_on` null.
- `cloud_jobs.job_state` enum (6 values): `created, retry, active, completed, cancelled, failed` (NO `expired`).
- Stored functions in `cloud_jobs` (6): `create_queue`, `delete_queue`, `job_now`, `job_table_format`, `job_table_run`, `job_table_run_async` (NO `fetch`/`complete`/`fail`/`heartbeat`/`expire`).
- `job` columns: 37 (uses `deletion_seconds`, `heartbeat_on`, `heartbeat_seconds`, `blocked`, `blocking`, `pending_dependencies`, `source_*`, `trace_context`, `upsert_by_key`; NO `lease_token`).
- `queue` columns: 39; 12 queues including:
  - `cpu-orders-v1` (`standard`, retry 3/2s backoff, expire 60s)
  - `cpu-orders-failed-v1` (`standard`, retry 1000/5s backoff, expire 900s)
  - `cpu-orders-reconcile-v1` (`singleton`, retry 3/5s linear, expire 60s)
  - `remote-orders-v1` (`standard`, retry 3/5s backoff, expire 900s)
  - `remote-orders-control-v1` (`standard`, retry 3/5s backoff, expire 120s)
- Claim SQL in `pg-boss@12.38.1/dist/plans.js`: `FOR UPDATE OF j SKIP LOCKED` (supported by partial index `job_common_i11`).
- Aggregate `cloud_jobs.job` counts: `completed=44737`.

## 3. Orders, Leases & Worker Heartbeat Schema (`public`)

- `public.orders` (17 cols): CHECK `state IN ('queued','running','retrying','completed','cancelled','failed')`, `execution_kind IN ('local','remote','provider')`, `book IN ('sandbox','live')`. Aggregate counts: `local/cpu-orders-v1/completed=13`, `remote/remote-orders-control-v1/completed=1`, `remote/remote-orders-v1/completed=5`, `remote/remote-orders-v1/cancelled=1`.
- `public.remote_executions` (25 cols): CHECK `phase IN ('planned','dispatching','observing','terminal')`, `lease_action IN ('dispatch','observe','cancel')`, holds real fencing lease (`lease_generation int8 >= 0`, `lease_token uuid`, `lease_until timestamptz`). Aggregate count: `terminal=1`.
- `public.execution_workers` (12 cols): holds worker lease (`owner_token uuid`, `observed_at`, `expires_at >= observed_at`).
- `order-worker.js` timers: heartbeat `10_000 ms`, admission/pool probes `30_000 ms`, earnings reconciler `60_000 ms`.

## 4. Cutover Gap List vs `origin/main` Pure-GS Subsystems

| # | Area | `origin/main` Assumption | Live `globalsystem_cloud_dev` Reality | Cutover Action Required |
| --- | --- | --- | --- | --- |
| G1 | Schema name | `pg-boss-pure-gs` (`9a24e0ee`) emits `pgboss.*` | Live schema is `cloud_jobs` | Parameterize/switch schema prefix to `cloud_jobs` |
| G2 | SQL execution model | Synthetic RPC (`pgboss.fetch/complete/fail/heartbeat/expire`) | 0 CRUD stored functions; `pg-boss@12.38.1` uses direct table CTE + `FOR UPDATE OF j SKIP LOCKED` | Replace RPC templates with v46 table-level CTE SQL frames |
| G3 | `job_state` enum | 7 states (includes `EXPIRED=5`) | 6 states (`created,retry,active,completed,cancelled,failed`; NO `expired`) | Map `EXPIRED` -> `retry`/`failed` expiration transition; drop `expired` enum assumption |
| G4 | Lease token placement | 64-bit `lease_token_{lo,hi}` on queue job slot | `cloud_jobs.job` has no `lease_token`; UUID `lease_token` + `lease_generation` live on `public.remote_executions`, `owner_token` on `public.execution_workers` | Split queue-job heartbeat (`heartbeat_on`) from execution lease fencing |
| G5 | Table topology & retention | Classic `job` + `archive` assumed | `version=46`, partitioned `job` + `job_common`, `deletion_seconds`, no `archive` table | Target `cloud_jobs.job` directly without `archive` inserts |
| G6 | Multi-queue routing | Single implicit queue | 12 queues across `standard`/`singleton`/`exclusive` policies (`cpu-orders-v1`, `remote-orders-v1`, `remote-orders-control-v1`, etc.) | Bind pure-GS worker loop to explicit queue allowlist |
| G7 | `timer-loop-pure-gs` wiring | Generic monotonic loop (`5b8b6f9e`) | 4 distinct intervals: 10s heartbeat, 30s probes, 30s poolProbes, 60s earningsTicks | Configure 4 timer slots matching `order-worker.js` |
| G8 | `pg-wire-pure-gs` live auth | Unit gate verified offline (`75843d2d`) | Docker bridge `127.0.0.1:55432` enforces `scram-sha-256` | Add live read-only shadow handshake using `DATABASE_PASSWORD_FILE` (`EF_FS_RO`) |

## 5. Gate Verification

- `ai_cloud_orders_shadow_contract_gate.elf`: ` B`, sha256 ``, `DET=true`, `ELF64_ZERO_LIBC=PASS` (`INTERP=0 DYNAMIC=0 NEEDED=0`).
- Baseline under `env -i PATH=""`: `1 24 24 0 1 1 1 1` (24/24 PASS).
- Negative drift check (`GSSH` + `pg_major=15`): fail-closed (`ok=0, first_fail_id=1, pg_env_auth_ok=0`).
