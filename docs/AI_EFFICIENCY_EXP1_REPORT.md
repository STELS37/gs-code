# AI Efficiency Experiment 1 — 3 New Unknown Tasks (GS vs Python 3.13 vs TypeScript/Node 22)

**Experiment ID:** `GS-MASTER-AI-HONEST-BENCH-3-UNKNOWN-TASKS`
**Date (UTC):** `2026-12-26T08:10:57Z`
**Host / Repo:** `de3:/srv/projects/gs-code/` @ `7a4a7ec4b7f3f20bec623583dbe7e12ab3cf7393` (`main`)
**Harness Path:** `/tmp/gs-exp1-honest-bench/run_exp1.py` (outside `benchmarks/agentic-arena/`)
**Raw Results:** `/tmp/gs-exp1-honest-bench/results_exp1.json`

## Measurement Disclosure

All metrics below are **local deterministic harness measurements** executed on `de3` with identical task logic and hidden verification suites (`/tmp/gs-exp1-honest-bench/hidden_tests.json`). **No live multi-LLM API token counts were collected or fabricated.** Source byte size and LOC are reported honestly as code-footprint proxies only.

## Frozen Toolchain Snapshot

| Component | Version / SHA-256 |
|---|---|
| `git HEAD` | `7a4a7ec4b7f3f20bec623583dbe7e12ab3cf7393` (`main`) |
| Python | `Python 3.13.5` (stdlib only) |
| TypeScript runtime | Node `v22.23.5` native type-stripping (`tsc_available: false`) |
| `scripts/gs` | `ee817891e01bcaba68136462d8ec7fbf65176429cf0bc1c37f40854fcba37c05` |
| `scripts/gs-selfhost-compile.sh` | `33555ca3b7e8f4c089640524f14281be42ca99ceb8dd1d76d8b8974c06f07a7c` |
| `scripts/gs-run.sh` | `eb871da53fbd4854ad4c250b86113396c0e2bc8f8dea29c08c6f2603b0ead154` |
| `selfhost-pure-gs/bin/gs.elf` | `67ca3a2073dea38650bd161c79585333f6dfb80b4e3e7d0fee67c8e30e62af88` |
| `selfhost-pure-gs/bin/gs_driver_p3.elf` | `dd7b224a8450ae926c139768a91bf15de72f8ba9f16ae31ab1109869c865f8e7` |
| `selfhost-pure-gs/gen/native-record-elf-linker-linux.elf` | `22575945ac7875aed1acfd37afc2b46e59967ce6a4ee85395fc7d13f8a49be70` |
| `selfhost-pure-gs/gen/native-record-emitter-linux.elf` | `57b4efc0c4a89ab36bb8208efaa2820958cb6e9184a9565ceabb51b02ab736c4` |
| `selfhost-pure-gs/gen/native-record-projector-linux.elf` | `56e3c004f605ccc8552d7f5fd4e65450c5f0908f65dfaeaa90a23bbfda32cd69` |
| `selfhost-pure-gs/gen/native-source-inventory-builder-linux.elf` | `b355ad726962c7f46b161463c7654eac6b84f1a3a59e934aa3b4cc4becf09f9d` |
| `selfhost-pure-gs/gen/native-source-inventory-resolver-linux.elf` | `d4121e1c5ef879ee28d60daf13c759e4bf69d6b9d16143d8751ed99a4de581d3` |

## Tasks (3 Brand-New Unknown Tasks)

- **Task A (`task_a_invoice`, 12 hidden assertions):** End-to-end invoice validation (`qty`, `unit_price`, `disc_bp`, `tax_bp`, `credit_limit`), tiered discount cap (`>3000 bp`), integer-floor tax calculation, credit state update, and `out_op`-selected field export.
- **Task B (`task_b_policy`, 13 hidden assertions):** Unexpected `v2` fee policy change at `cutoff_epoch=20261201` (min 100, 3% up to 50,000, 1.5% above, cap 2,500, express surcharge +50) while preserving historical `v1` records (`epoch < cutoff_epoch`: flat 2% capped at 500).
- **Task C (`task_c_cross_module`, 8 hidden assertions):** Two-module composition (`billing_net` + `risk_check`) starting from a seeded cross-module bug (sign error `+ reserve_buf` instead of `- reserve_buf`, plus strict `< limit` instead of `<= limit`). Attempt 1 runs buggy code; Attempt 2 diagnoses, patches, rebuilds, and verifies zero regressions.

## Aggregate Comparison (33 Hidden Assertions Total)

| Metric | GS (zero-libc ELF64) | Python 3.13.5 | TypeScript (Node 22.23.5) |
|---|---:|---:|---:|
| Tasks Passed (final) | 3 / 3 | 3 / 3 | 3 / 3 |
| Hidden Assertions Passed (final) | 33 / 33 | 33 / 33 | 33 / 33 |
| Total Compile Time (Tasks A+B+C fixed) | 184.64 ms | 0.00 ms | 0.00 ms |
| Total Exec Time (33 invocations) | **21.93 ms** | 585.37 ms | 2,620.90 ms |
| Total Wall Clock (incl. Task C retry) | **339.33 ms** | 728.49 ms | 3,304.81 ms |
| Total CLI Tool Calls / Steps | 10 | **4** | **4** |
| Source LOC | **43** | 64 | 67 |
| Source Bytes | **2,151 B** | 2,574 B | 2,759 B |

### Per-Task Breakdown

| Task | Stack | 1st-Try Pass | Retries | Compile (ms) | Exec (ms) | Wall (ms) | Tool Calls | ELF Bytes | Found / Missed Defects |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Task A (`invoice`, 12) | GS | Yes | 0 | 70.43 | 4.97 | 75.47 | 2 | 3,699 | 0 / 0 |
| Task A (`invoice`, 12) | Python | Yes | 0 | 0.00 | 214.77 | 214.91 | 1 | — | 0 / 0 |
| Task A (`invoice`, 12) | TS/Node22 | Yes | 0 | 0.00 | 939.83 | 939.97 | 1 | — | 0 / 0 |
| Task B (`policy`, 13) | GS | Yes | 0 | 69.21 | 5.08 | 74.41 | 2 | 3,555 | 0 / 0 |
| Task B (`policy`, 13) | Python | Yes | 0 | 0.00 | 209.34 | 209.51 | 1 | — | 0 / 0 |
| Task B (`policy`, 13) | TS/Node22 | Yes | 0 | 0.00 | 990.63 | 990.82 | 1 | — | 0 / 0 |
| Task C (`cross-module`, 8) | GS | No | 1 | 45.00 | 11.88 | 189.45 | 6 | 2,563 | 5 / 0 |
| Task C (`cross-module`, 8) | Python | No | 1 | 0.00 | 161.26 | 304.07 | 2 | — | 5 / 0 |
| Task C (`cross-module`, 8) | TS/Node22 | No | 1 | 0.00 | 690.44 | 1,374.02 | 2 | — | 5 / 0 |

GS native diagnostic tools verified live on buggy Task C (`risk_check`):
- `./scripts/gs query /tmp/gs-exp1-honest-bench/task_c_buggy.gs risk_check` → `rc=0`, `40.57 ms`, `496 B` output
- `./scripts/gs impact /tmp/gs-exp1-honest-bench/task_c_buggy.gs risk_check` → `rc=0`, `6.88 ms`, `173 B` output

## #1 Measured Ergonomic Bottleneck

**Silent Binary `i64` LE Stdin/Stdout ABI + Single-Scalar Return Ergonomics.**
Direct CLI invocation of a compiled GS binary (`/tmp/gs-exp1-honest-bench/build/cli_arg_probe.elf 7 3`) failed with **`exit_code=2`, empty `stdout`, and empty `stderr`** (`2.28 ms`). An agent or developer must already know that compiled zero-libc ELFs expect packed little-endian `i64` words on `stdin` and emit a single `i64` word on `stdout` (wrapped via `scripts/gs-run.sh`). For multi-field outputs (Task A: `status`, `total`, `remaining_credit`, `tax`, `discount_amt`), callers had to introduce an `out_op` selector argument and make multiple invocations, whereas Python/TS return structured objects directly.

Secondary trade-off observed:
- GS took **2.5× more CLI tool calls** (`10` vs `4`) because compile + diagnostic steps are explicit, though GS was still **2.15× faster end-to-end than Python** (`339.33 ms` vs `728.49 ms`) and **9.74× faster than Node 22 TS** (`3,304.81 ms`) thanks to `21.93 ms` total native execution (`26.7×` faster than Python, `119.5×` faster than Node 22 TS).
- Node 22 ran without `tsc` (`tsc_available: false`), so TypeScript type safety was stripped rather than statically verified in this environment.

## Recommended Next Step

Add an optional `--emit-usage` / structured-error stderr path (or wrapper-generated JSON/text ABI flag) so invalid CLI invocations never exit silently with `rc=2`, and run a follow-up blind multi-LLM live token benchmark on these exact 3 tasks once the unified GS driver ergonomics are updated.
