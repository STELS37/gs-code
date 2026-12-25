# Pure-GS Cron Expression Parser & Scheduler Subsystem

Standalone deterministic zero-libc Pure-GS cron expression parser (5- and 6-field) and scheduler engine (next-run timestamp calculation, missed-run window check, overlap guard) under `selfhost-pure-gs/integrations/cron-sched-pure-gs/` (no changes to `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`; zero `.sh`, `.py`, `.mjs`, or `.c` files).

## Artifacts

- `cron_sched_pure_gs_gate.gs` — strict linear `s:ints` implementation (no recursion, no linear binding reuse per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`) + 36-check deterministic self-test & negative-rejection gate.
- `cron_sched_pure_gs_gate.elf` — compiled standalone ELF64 binary (`210010` bytes, `sha256: a32ed3a1e9e56b23c78278759f3665ea0dda9f84a4934ac299e61bd6c6291c2e`).
- `SHA256SUMS` — SHA-256 manifest for all files in this directory.

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/cron-sched-pure-gs/cron_sched_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/cron-sched-pure-gs/cron_sched_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Determinism: `DET=true` (2 independent compiles produce identical `210010`-byte ELF64)
- Zero-libc: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Execution under `env -i PATH=""` with `<Q 8192` + 32,768 zero bytes on stdin:
  - Exit code: `0`
  - 2-run output SHA-256 parity: `ee01a1323e44222d798f3e37e5ff5f0bb4157686f510d2e9ecf0d7e0ac9782b4` (`PARITY=True`)
  - Summary words `s[7936..7943]`: `(1, 36, 36, 0, 1, 1, 1, 1129467726)` (`magic = 0x43524F4E "CRON"`, `abi_ver = 1`)
  - Result: **`PASS=36/36`** (`parser_ok=1`, `sched_ok=1`)

## Coverage (36 checks)

- **Parser (20 checks, `parser_ok=1`)**:
  - 5-field (`min hour dom month dow`) and 6-field (`sec min hour dom month dow`) expressions
  - Wildcards (`*`), ranges (`a-b`), lists (`a,b`), steps (`*/k`, `a-b/k`)
  - Case-insensitive 3-letter month names (`JAN..DEC`) and day-of-week names (`SUN..SAT`)
  - Day-of-week `7` normalized to Sunday `0`
  - Leap-year calendar math (`2000`, `1900`, `2024`, `2025`, `days_in_month`)
  - Reject empty expression (`err=1`), bad field counts 4/7 (`err=2`)
  - Reject out-of-range values: `min=60`, `hour=24`, `dom=0/32`, `month=0/13`, `dow=8` (`err=4`)
  - Reject `step=0` (`*/0`, `1-10/0`, `err=6`), reversed ranges (`10-5`, `err=5`), malformed tokens (`abc`, `1,`, `*/`, `err=3`)
- **Scheduler (16 checks, `sched_ok=1`)**:
  - Deterministic next-run timestamp calculation for 5- and 6-field expressions with year rollover
  - Feb 29 leap-year matching (`2024-02-29` and skipping non-leap years to `2028-02-29`)
  - Impossible date rejection (`0 0 30 2 *`, `0 0 31 4 *`, and `validate_date` for `2025-02-29`/`2026-04-31`/`2026-13-01`, `err=7`)
  - Exact POSIX OR-rule when both DOM and DOW are restricted (`0 0 15 * FRI`), plus DOM-only and DOW-only cases
  - Missed-run window detection (count, first/last missed timestamps, grace window in/out, invalid window `err=9`)
  - Overlap guard lifecycle (single-flight active run tracking, reject `err=8` while active, finish, restart)

## Region ABI (`8192` i32 words = `32768` bytes LE)

- `s[0..511]`: Input byte buffer (1 byte per i32 word, masked `& 255`)
- `s[512..726]`: Parsed bitmasks (`sec`, `min`, `hour`, `dom`, `month`, `dow`)
- `s[1024..1071]`: Output metadata, error code (`0=OK`, `1..9`), next-run fields/timestamp, missed-window and overlap-guard state
- `s[1536..1791]`: Scratch slots
- `s[7936..7943]`: Summary tuple `(overall_ok, passed, total, last_fail, parser_ok, sched_ok, abi_ver, magic)`
- `s[7944..7979]`: Per-check `PASS(1)/FAIL(0)` flags for checks `1..36`
