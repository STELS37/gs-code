# GlobalSystem AI Cloud Orders — Pure-GS Zero-Libc Runtime Supervisor

Directory: `selfhost-pure-gs/integrations/ai-cloud-orders-runtime/`

Upper-level deterministic Pure-GS zero-libc runtime supervisor and lifecycle gate layered above:
- `pg_boss_pg_wire_dispatcher.{gs,elf}` (`72e74df6`, `125,018 B`, `28/28 PASS`)
- `ai_cloud_orders_shadow_contract_gate.{gs,elf}` (`e85d7aff`, `20,650 B`, `24/24 PASS`, PG 16.16, `cloud_jobs` v46 / `pg-boss 12.38.1`)

Strictly pure `.gs` -> static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`) compiled via `gs_driver_p3.elf`. Zero `.sh`, `.py`, `.mjs`, or `.c` files added.

## Binary & Integrity

- `ai_cloud_orders_runtime_gate.elf`: `42,778 B`, sha256 `33e5a3c03b7407edfa79eed8a280ca3832aac0b2468c750cbc2b1dd553b366a5`
- Compile flags: `--det-compile --regions 1 --scalars 0 --geo 8192,0,0 --region-result`
- ABI: framed stdin (`u64 LE` count `8192` + `8192 x i32 LE`), raw stdout (`8192 x i32 LE`, `32,768 B`).
- Magic: `1095717460` (`0x414F5254`, `"AORT"`), contract version `1`.

## Contract Coverage (32/32 Checks)

- **Group 1 (`s[7940]`, checks `1..6`)**: Magic/version, PG 16.16 / `cloud_jobs` v46 / 6-state enum anchor, worker lifecycle FSM (`INIT -> STARTING -> IDLE -> CLAIMING -> LEASED -> RUNNING -> COMPLETE -> IDLE`, `RENEW_LEASE`, `RETRY_WAIT -> CLAIMING`).
- **Group 2 (`s[7941]`, checks `7..12`)**: Clock regression guard, heartbeat freshness (`<= 30000 ms`), split-plane lease fencing (`owner_token`, monotonic `lease_generation`), lease renew threshold (`<= 20000 ms`), health readiness evaluation.
- **Group 3 (`s[7942]`, checks `13..18`)**: Exponential backoff (`1000 ms * 2^attempt`, overflow-safe cap `300000 ms`, deterministic jitter `<= 250 ms`), retry progression, poison-pill & fatal-error DLQ routing.
- **Group 4 (`s[7943]`, checks `19..23`)**: Signal handling (`SIGTERM`/`SIGINT` immediate stop when idle vs. bounded drain when active, `SIGHUP` reload flag, `SIGUSR1` health snapshot), drain completion/timeout, `TimeoutStopSec` bounds (`5000..60000 ms`).
- **Group 5 (`s[7944]`, checks `24..26`)**: 4-slot timer intervals (`10s` heartbeat, `30s` probes, `30s` pool probes, `60s` earnings ticks) and explicit multi-queue allowlist (`>= 12` queues).
- **Group 6 (`s[7945]`, checks `27..32`)**: Negative fail-closed checks (illegal transitions on `DLQ`/`STOPPED`/`IDLE`, clock regression, stale heartbeat, expired/zero-token lease, PG 15 / schema v45 / 7-state enum drift, unknown signal, bad timer/drain bounds).

## Output Layout

- `s[7872..7903]`: per-check pass flags (`1=PASS`, `0=FAIL`) for checks `1..32`.
- `s[7920..7927]`: supervisor transition plan (`next_state`, `err_code`, `accept_new_claims`, `renew_needed`, `health_ok`, `computed_backoff_ms`, `dlq_routed`, `reload_pending`).
- `s[7936..7947]`: gate summary (`ok`, `passed=32`, `total=32`, `first_fail_id=0`, `g1..g6`, `magic=1095717460`, `version=1`).

## Verification

- `BASELINE` (all-zero stdin, 2-run parity under `env -i PATH=""`): `(1, 32, 32, 0, 1, 1, 1, 1, 1, 1, 1095717460, 1)`, output sha256 `01e1ac6fa6d704fe8e05fbbf92c41451ba88c0592d77ce625521d1f26d0b440e`.
- `DRAIN` (`AORT`, `RUNNING` + `SIGTERM`): `next_state=8 (DRAINING)`, `accept_new=0`, `err_code=0`.
- `NEG_DRIFT` (`AORT`, PG 15 + v45 + clock regression): fail-closed `ok=0`, `28/32`, `first_fail_id=2`, `next_state=99`, `err_code=7`.
- `DLQ` (`AORT`, `FAIL_RETRY` at `4/5`): `next_state=7 (DLQ)`, `err_code=8`, `dlq_routed=1`, `backoff=16175 ms`.
