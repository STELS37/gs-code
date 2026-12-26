# AI Efficiency EXP1 Fix #1 — `gs-run.sh` ABI Ergonomics Report (Re-Benchmarked)

**Task ID:** `GS-MASTER-FIX-EXP1-ABI-ERGONOMICS` / `GS-MASTER-AI-EFFICIENCY-EXP1-REBENCH-AFTER-FIX`
**Date (UTC):** `2026-12-26T08:26:46Z`
**Baseline Ref:** `01f239c4a5da` (`docs/AI_EFFICIENCY_EXP1_REPORT.md`)
**Fix Commit:** `64678b35309b814c1c1510e305980f6e729c4f69` (`scripts/gs-run.sh` `--json` / `--fields` / hints)
**Measured HEAD:** `51131bca9064c7d65f1ab03c12f9d218e423073e` (`origin/main`, includes `64678b35309b` and `939c4db3a` MP-3e)
**Target Repo:** `de3:/srv/projects/gs-code/`
**Harness / Raw JSON:** `/tmp/gs-exp1-honest-bench/rebench_after_fix.py` → `/tmp/gs-exp1-honest-bench/results_exp1_rebench_after_fix.json`

## Measurement Disclosure

All figures below are **verified local deterministic harness measurements** on `de3` (`Python 3.13.5`, `Node v22.23.5`, `tsc_available: false`). **No live multi-LLM API token counts were collected or fabricated.** Previous modeled CLI-step estimates (`4–5`) have been replaced with actual measured counts and side-by-side timings.

## Counterexample Reproduced (Pre-Fix & Preserved ABI)

Direct invocation of a compiled zero-libc ELF64 with plain decimal CLI arguments (`/tmp/gs-exp1-honest-bench/build/cli_arg_probe.elf 7 3`) exits silently with `exit_code=2`, empty `stdout`, and empty `stderr` (`5.06 ms`) because the compiled binary ABI expects packed little-endian `i64` words on `stdin` and emits a single `i64` word on `stdout`.

- Wrapper valid call (`sh scripts/gs-run.sh --json cli_arg_probe.elf 7 3`) → `rc=0`, `15.24 ms`, `{"app":"/tmp/gs-exp1-honest-bench/build/cli_arg_probe.elf","abi_scalars":2,"args":[7,3],"result":10,"rc":0}`.
- Wrapper invalid decimal arg (`sh scripts/gs-run.sh cli_arg_probe.elf abc`) → `rc=2`, `11.92 ms`, `stderr`: `ERR: invalid decimal i64 arg 'abc'. Hint: gs-run.sh packs decimal ints into i64 LE stdin for compiled ELFs; use --fields k0,k1,... for multi-field out_op results.`

## Fix Applied (`scripts/gs-run.sh`, Pure POSIX `sh`)

Strictly backwards-compatible ergonomic improvements landed in `64678b35309b` without modifying `scripts/build-pure-gs.sh`, `scripts/gs-land.sh`, or any compiled binary `i64` LE stdin/stdout ABI (zero Python, zero Node, zero `awk`, zero libc, zero new `.elf`, zero new `.c`):

1. **`--json` structured output mode:** Emits a single JSON line with `app`, `abi_scalars`, `args`, `result`, and `rc=0` (plain invocations still print the decimal integer).
2. **`--fields k0,k1,...` single-command multi-field sweep:** Accepts base decimal arguments once, sweeps the final `out_op` scalar across `0..K-1`, and prints `k=v` lines or (with `--json`) one compact JSON object `{"app":"...","abi_scalars":N,"base_args":[...],"fields":{...},"rc":0}`.
3. **Actionable one-line `stderr` hints (no silent `rc=2`):** Empty invocation, unknown flag, missing/empty `--fields`, and non-decimal arguments exit `2` with an actionable `i64 LE` hint; zero-arg calls on multi-scalar targets emit a one-line `HINT:` while preserving `0`-padding (`rc=0`); `--help` / `-h` exits `0`.
4. **Lazy `TC_FP` computation:** Skips toolchain SHA-256 hashing for direct `*.elf` targets and `--help` / error paths.

Regression suite: `scripts/test-gs-run-ergonomics.py` (8/8 checks, wired into `scripts/gs-test-all.sh` step `4e`).

## Measured Multi-Field Single-Record Read (Task A 5 fields + Task B 3 fields)

Measured side-by-side on the same host/HEAD (`51131bca9064`), comparing the pre-fix `out_op` loop (8 separate `gs-run.sh` calls: `5 + 3`) against `--json --fields` (2 calls: `1 + 1`), with exact output parity (`Task A`: `{"status":101,"total":0,"remaining_credit":0,"tax":0,"discount_amt":0}`, `Task B`: `{"fee":300,"grand_total":10300,"policy_ver":2}`):

| Runner Path | Before (`out_op` loop) | After (`--json --fields`) | Speedup / Delta |
|---|---:|---:|---:|
| Warm `.gs` source (`gs-run.sh`) | 8 calls / `12,651.74 ms` | **2 calls / `3,014.76 ms`** | **-75% calls, 4.20× faster** (`A: 1,404.07 ms`, `B: 1,610.67 ms`) |
| Direct `.elf` (`gs-run.sh`, lazy `TC_FP`) | 8 calls / `156.42 ms` | **2 calls / `59.70 ms`** | **-75% calls, 2.62× faster** (`A: 32.44 ms`, `B: 27.24 ms`) |

## Full Re-Benchmark Across All 3 Unknown EXP1 Tasks (33/33 Hidden Assertions)

### Aggregate Comparison (Fixed Tasks A+B+C + Task C Buggy→Fixed Retry)

| Metric | GS (`gs-run.sh` `.gs` src) | GS (`gs-run.sh` `.elf`, lazy `TC_FP`) | GS (direct `i64 LE` ELF) | Python 3.13.5 (batch) | Node `v22.23.5` TS (batch) |
|---|---:|---:|---:|---:|---:|
| Hidden Assertions Passed (final) | 33 / 33 | 33 / 33 | 33 / 33 | 33 / 33 | 33 / 33 |
| Task C Defects Caught / Missed | 5 / 0 | 5 / 0 | 5 / 0 | 5 / 0 | 5 / 0 |
| Cold First-Call Compile+Run (A+B+C_buggy+C_fixed) | `7,105.31 ms` | — (prebuilt) | — (EXP1: `184.64 ms` raw compile) | `0.00 ms` | `0.00 ms` |
| Warm Suite Wall Time (incl. Task C retry) | `51,718.59 ms` | **`791.67 ms`** | — | `123.79 ms` | `360.68 ms` |
| Final Exec Time (33 assertions) | — (wrapped) | — (wrapped) | `43.40 ms` | `0.04 ms` (in-process) | `0.27 ms` (in-process) |
| Suite Wrapper Calls (grouped vs ungrouped) | **34** (vs 41) | **34** (vs 41) | 41 raw stdin/stdout | 4 | 4 |
| E2E CLI Steps (incl. Task C retry) | **6** (w/ `query`+`impact`) / **4** (run-only) | 4 (run-only) | 10 (EXP1 pre-fix) | 4 | 4 |
| Fixed Source LOC (non-empty lines) | **41** | **41** | **41** | 59 | 67 |
| Fixed Source Bytes (UTF-8) | **2,151 B** | **2,151 B** | **2,151 B** | 2,574 B | 2,759 B |

*Reference note vs original EXP1 (`01f239c4a5da`):* Original EXP1 invoked Python/Node as one subprocess per test case (`Python`: `585.37 ms` exec / `728.49 ms` wall; `Node TS`: `2,620.90 ms` exec / `3,304.81 ms` wall; `GS direct ELF`: `21.93 ms` exec / `339.33 ms` wall incl. compile & retry). Above, Python/Node batch mode (`4` total CLI calls) is shown for realistic single-call CLI comparison alongside GS direct-ELF and `gs-run.sh` wrapper timings. Non-empty LOC (`41 / 59 / 67`) differs slightly from EXP1's raw line count (`43 / 64 / 67`), while UTF-8 byte sizes (`2,151 / 2,574 / 2,759 B`) are identical.

### Per-Task Breakdown

| Task | Runner | Passed / Failed | Wrapper Calls | Cold 1st Call (ms) | Warm Suite Wall / Exec (ms) | LOC (non-empty) | Bytes |
|---|---|---:|---:|---:|---:|---:|---:|
| Task A (`invoice`, 12) | GS `gs-run.sh` `.gs` | 12 / 0 | 7 | `1,498.73` | `10,482.13` (wall) | 18 | 823 |
| Task A (`invoice`, 12) | GS `gs-run.sh` `.elf` | 12 / 0 | 7 | — | `224.24` (wall) | 18 | 823 |
| Task A (`invoice`, 12) | GS direct ELF | 12 / 0 | 12 | — | `32.77` (exec) | 18 | 823 |
| Task A (`invoice`, 12) | Python 3.13.5 | 12 / 0 | 1 | `0.00` | `38.01` (wall) / `0.02` (exec) | 27 | 1,020 |
| Task A (`invoice`, 12) | Node 22 TS | 12 / 0 | 1 | `0.00` | `86.82` (wall) / `0.09` (exec) | 31 | 1,093 |
| Task B (`policy`, 13) | GS `gs-run.sh` `.gs` | 13 / 0 | 11 | `2,438.20` | `17,163.05` (wall) | 14 | 824 |
| Task B (`policy`, 13) | GS `gs-run.sh` `.elf` | 13 / 0 | 11 | — | `234.78` (wall) | 14 | 824 |
| Task B (`policy`, 13) | GS direct ELF | 13 / 0 | 13 | — | `6.24` (exec) | 14 | 824 |
| Task B (`policy`, 13) | Python 3.13.5 | 13 / 0 | 1 | `0.00` | `33.08` (wall) / `0.02` (exec) | 19 | 931 |
| Task B (`policy`, 13) | Node 22 TS | 13 / 0 | 1 | `0.00` | `85.19` (wall) / `0.10` (exec) | 22 | 987 |
| Task C (`cross-module`, 8, retry) | GS `gs-run.sh` `.gs` | A1 `3/5`, A2 `8/0` | 16 | `1,620.89` + `1,547.49` | `24,073.41` (wall, A1+A2) | 9 | 504 |
| Task C (`cross-module`, 8, retry) | GS `gs-run.sh` `.elf` | A1 `3/5`, A2 `8/0` | 16 | — | `332.65` (wall, A1+A2) | 9 | 504 |
| Task C (`cross-module`, 8, retry) | GS direct ELF | A1 `3/5`, A2 `8/0` | 16 | — | `18.87` (exec A1+A2) / `4.39` (A2) | 9 | 504 |
| Task C (`cross-module`, 8, retry) | Python 3.13.5 | A1 `3/5`, A2 `8/0` | 2 | `0.00` | `52.70` (wall A1+A2) / `0.01` (A2 exec) | 13 | 623 |
| Task C (`cross-module`, 8, retry) | Node 22 TS | A1 `3/5`, A2 `8/0` | 2 | `0.00` | `188.67` (wall A1+A2) / `0.09` (A2 exec) | 14 | 679 |

## Key Finding & Next Bottleneck Surfaced

1. **ABI ergonomics gap resolved:** `--json --fields` cuts multi-field record reads from `8 → 2` calls (`-75%`, **4.20×** faster on warm `.gs` source, **2.62×** faster on direct `.elf`), reduces E2E CLI steps from `10 → 6` (with `gs query`+`gs impact`) or `10 → 4` (run-only, matching Python/TS), and eliminates silent `rc=2` failures with actionable `i64 LE` hints.
2. **New #1 measured wrapper bottleneck (`65.3×` gap):** On `.gs` source targets, `scripts/gs-run.sh` still pays ~`1.5 s`/call for per-invocation `TC_FP` SHA-256 toolchain hashing (`51,718.59 ms` warm suite vs `791.67 ms` on direct `.elf` with lazy `TC_FP`). Caching `TC_FP` by toolchain `(mtime, size)` or adding a batch test-input mode to `gs-run.sh` would close nearly the entire warm-suite gap.

## Safety & Hygiene Notes

- `scripts/gs-run.sh` remains `#!/bin/sh`, mode `0755`, pure POSIX; binary `i64 LE` stdin/stdout ABI unchanged.
- Zero new `.elf`, zero new `.c`, zero `.bak*`/`.mcpbackup*`, zero git worktrees/feature branches, zero fenced files touched.

## Fix #2: `TC_FP` Metadata-Keyed Cache + `--batch` Execution Mode (`GS-MASTER-GS-RUN-TCFP-CACHE-AND-BATCH`)

**Raw JSON:** `/tmp/gs-exp1-honest-bench/results_exp1_tcfp_cache.json`
**Tests:** `scripts/test-gs-run-tcfp-cache.py` (`GS_RUN_TCFP_CACHE_TESTS=PASS checks=8/8 cold_ms=1558.19 warm_ms=74.71 speedup=20.86x`)

### Changes in `scripts/gs-run.sh` (Pure POSIX `sh`, Zero New `.c`, Zero New `.elf`)

1. **Invalidation-correct `TC_FP` cache (`$CACHE_DIR/tc_fp.cache`, overridable via `GS_RUN_TC_FP_CACHE`):** Caches `v1 <64-hex-sha256>` alongside the live `stat -c '%n|%.9Y|%s'` manifest (`path|mtime_ns|size`) for `$LAUNCHER`, `$GEN_DIR/*.elf`, and `$GEN_DIR/native-record-instruction-atlas.s32`. Any byte/mtime/size/file-set change invalidates immediately and recomputes full SHA-256 atomically via `mktemp_cmd` + `fs_ops mv -f`.
2. **Fail-closed corruption & verification:** Malformed cache headers, non-hex/short hashes, or empty manifests fail closed (`rc=1`, `ERR: corrupt TC_FP cache`). New `--verify-toolchain` (or `GS_RUN_VERIFY_TOOLCHAIN=1`) always recomputes SHA-256 and fails closed (`rc=1`, `ERR: TC_FP cache mismatch`) if the manifest matches while bytes differ (same-mtime/same-size tamper).
3. **`--batch` stdin execution mode:** Resolves `TC_FP` and `RES_ELF` once, then reads space-separated decimal `i64` arg lines from stdin (skipping blank/`#` lines), supporting plain, `--json`, and `--fields k0,k1,...`. Invalid args or positional args fail closed (`rc=2`).

### Before / After Re-Benchmark (`--no-sandbox` note below)

*Note on `run_app_elf`:* `origin/main:scripts/gs-run.sh` (`91372dc61`) defaults to `$SEED_BIN --sandbox-landlock`, which the current `bootstrap/gs-seed.x86_64.elf` rejects as an unknown flag (`rc=2`). The harness below passed `--no-sandbox` for both `.gs` and `.elf` paths to measure `TC_FP` cache and `--batch` apples-to-apples without modifying the `91372dc61` Landlock policy line.

#### Multi-Field Single-Record Read (Task A 5 fields + Task B 3 fields)

| Runner Path | Before (`5e56a79b0ac5`, uncached `TC_FP`) | After (cached `TC_FP`) | Speedup vs Before |
|---|---:|---:|---:|
| Warm `.gs` (`out_op` 8-call loop) | `12,651.74 ms` (8 calls) | **`1,309.29 ms`** (8 calls) | **9.66× faster** |
| Warm `.gs` (`--json --fields`, 2 calls) | `3,014.76 ms` (2 calls) | **`338.29 ms`** (2 calls; A `192.01`, B `146.25`) | **8.91× faster** |
| Direct `.elf` (`--json --fields`, 2 calls) | `59.70 ms` (2 calls) | `154.97 ms` (2 calls; A `88.72`, B `66.22`) | — (same-run baseline) |

#### Full 33/33 Suite (incl. Task C Buggy→Fixed Retry, 5/5 Defects Caught, 8/8 Fixed PASS)

| Metric | Before (`5e56a79b0ac5`) | After (cached `TC_FP`) | Speedup / Delta |
|---|---:|---:|---:|
| Warm `.gs` (`gs-run.sh`, 34 grouped calls) | `51,718.59 ms` | **`5,274.86 ms`** | **9.80× faster** |
| Warm `.gs` (`gs-run.sh --batch`, **4 calls**) | — | **`1,160.72 ms`** | **44.56× faster** (vs uncached 34-call) |
| Direct `.elf` (`gs-run.sh`, 34 grouped calls) | `791.67 ms` | `2,252.40 ms` (same run) | — (same-run baseline) |
| Warm `.gs` / Direct `.elf` gap | **65.3×** | **2.34×** (34 calls) / **0.52×** (`--batch` 4 calls) | **Gap closed (27.9× tighter; `--batch` beats 34-call `.elf`)** |
| Cold prime (4 targets + initial `TC_FP`) | `7,105.31 ms` | `2,774.48 ms` | **2.56× faster** |
| Direct `i64 LE` ELF final exec (A+B+C2) | `43.40 ms` | `107.48 ms` (same run) | — |

#### Per-Task Breakdown (Cached `TC_FP` & `--batch`, same run)

| Task | Warm `.gs` (grouped) | Warm `.gs --batch` (1 call) | Direct `.elf` (`gs-run.sh`) | Direct `i64 LE` ELF |
|---|---:|---:|---:|---:|
| Task A (`invoice`, 12/12) | `1,422.76 ms` (7 calls) | **`324.53 ms`** | `537.44 ms` (7 calls) | `22.31 ms` |
| Task B (`policy`, 13/13) | `1,909.69 ms` (11 calls) | **`338.72 ms`** | `533.43 ms` (11 calls) | `31.15 ms` |
| Task C buggy (`3/5`, defects caught) | `862.46 ms` (8 calls) | **`236.46 ms`** | `581.66 ms` (8 calls) | `3.74 ms` |
| Task C fixed (`8/8`) | `1,079.94 ms` (8 calls) | **`261.01 ms`** | `599.87 ms` (8 calls) | `54.02 ms` |
