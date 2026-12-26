# AI Efficiency EXP1 Fix #1 — `gs-run.sh` ABI Ergonomics Report

**Task ID:** `GS-MASTER-FIX-EXP1-ABI-ERGONOMICS`
**Date (UTC):** `2026-12-26T08:15:00Z`
**Baseline Ref:** `01f239c4a5da` (`docs/AI_EFFICIENCY_EXP1_REPORT.md`)
**Target Repo:** `de3:/srv/projects/gs-code/`

## Counterexample Reproduced (Pre-Fix)

Direct invocation of a compiled zero-libc ELF64 with plain decimal CLI arguments (`/tmp/gs-exp1-honest-bench/build/cli_arg_probe.elf 7 3`) exits silently with `exit_code=2`, empty `stdout`, and empty `stderr` because the compiled ELF ABI expects packed little-endian `i64` words on `stdin` and emits a single `i64` word on `stdout`.

Additionally, multi-field functions using the EXP1 `out_op` selector pattern required one separate `gs-run.sh` invocation per output field (5 calls for Task A `status`, `total`, `remaining_credit`, `tax`, `discount_amt`; 3 calls for Task B `fee`, `grand_total`, `policy_ver` — **8 wrapper calls** just to read both records, contributing to EXP1's `10` total CLI steps vs `4` for Python/TS).

## Fix Applied (`scripts/gs-run.sh`, Pure POSIX `sh`)

Strictly backwards-compatible ergonomic improvements added to `scripts/gs-run.sh` without modifying `scripts/build-pure-gs.sh`, `scripts/gs-land.sh`, or any compiled binary `i64` LE stdin/stdout ABI (zero Python, zero Node, zero `awk`, zero libc, zero new `.elf`, zero new `.c`):

1. **`--json` structured output mode:** Emits a single JSON line containing `app`, `abi_scalars`, `args`, `result`, and `rc=0` (plain invocations still print just the decimal integer result).
2. **`--fields k0,k1,...` single-command multi-field sweep:** Accepts base decimal integer arguments once, sweeps the final `out_op` scalar across `0..K-1`, and prints either `k=v` lines or (with `--json`) one compact JSON object `{"app":"...","abi_scalars":N,"base_args":[...],"fields":{...},"rc":0}`.
3. **Actionable one-line `stderr` hints (no silent `rc=2`):**
   - Empty invocation, unknown flag, missing/empty `--fields`, and non-decimal arguments each exit `2` with an actionable one-line hint explaining that compiled ELFs expect packed `i64 LE` stdin while `gs-run.sh` accepts plain decimal integers.
   - Zero-arg calls on multi-scalar targets emit a one-line `HINT:` on `stderr` while preserving `0`-padding (`rc=0`).
   - Added `--help` / `-h` (`rc=0`).
4. **Lazy `TC_FP` computation:** Skips toolchain SHA-256 hashing for direct `*.elf` targets and `--help` / error paths.

## Independent Verification & Measured Delta

Regression suite added at `scripts/test-gs-run-ergonomics.py` (8/8 checks, `/tmp/` scratch with `finally:` cleanup) and wired into `scripts/gs-test-all.sh` step `4e`:

- `GS_RUN_ERGONOMICS=PASS checks=8/8 task_a_calls=1/5_fields task_b_calls=1/3_fields`
- Direct compiled ELF `cli_arg_probe.elf`:
  - `struct.pack("<qq", 7, 3)` via `stdin` -> `rc=0`, unpacked `i64 == 10` (binary ABI strictly preserved).
  - Direct decimal CLI args `7 3` -> `rc=2`, empty `stderr` (expected upstream ELF ABI behavior unchanged).
  - Wrapper `sh scripts/gs-run.sh --json cli_arg_probe.elf 7 3` -> `rc=0`, `{"result":10,...}`.

Measured Task A + Task B multi-field benchmark (warm CAS, `/tmp/` with `finally:` cleanup):

| Metric | Before (`out_op` loop) | After (`--json --fields`) | Delta |
|---|---:|---:|---:|
| Task A + B wrapper calls | 8 (`5 + 3`) | **2** (`1 + 1`) | **-75% (4.0× fewer)** |
| Task A + B wall time | `11,125.30 ms` | **`3,159.06 ms`** | **3.52× faster** |
| Invalid arg `stderr` | silent / bare usage | actionable one-line `i64 LE` hint | resolved |
| Modeled EXP1 total CLI steps | 10 | **4–5** | **-50% to -60%** |
| Task A parity | `0, 990, 1010, 90, 100` | `{"status":0,"total":990,"remaining_credit":1010,"tax":90,"discount_amt":100}` | exact match |
| Task B parity (`v2`) | `350, 10350, 2` | `{"fee":350,"grand_total":10350,"policy_ver":2}` | exact match |

## Safety & Hygiene Notes

- `scripts/gs-run.sh` remains `#!/bin/sh`, mode `0755`, pure POSIX with zero external script tool dependencies.
- `gs-doctor.sh` tail showed two pre-existing unrelated checks (`GS_NATIVE_EXTRA_SUITE_GATE=FAIL`, `GS_MANIFEST_ABI_SYNC=FAIL drift=2` for `s1_s5_bytes`/`launcher_bytes`); neither is touched by this change.
- Phase 0 moratorium preserved: `elf_files=0` new `.elf` in Git, `0` new `.c`, `0` `.bak*`/`.mcpbackup*`, zero fenced files touched.
