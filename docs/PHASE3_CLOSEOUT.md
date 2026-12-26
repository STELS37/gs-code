# Phase 3 Closeout (`GS-REV-PHASE3-CLI-WRAPPER-AND-CLOSEOUT`)

Date: 2026-12-26
Target: `de3:/srv/projects/gs-code/`
Safety posture: Phase 0 Moratorium (`elf_files=0` in commit), C-FREEZE (0 new `.c`), 0 `.bak*`, 0 `git worktree`, direct push to `origin/main`.

## Deliverables & Commit SHAs

| Component | Path | Size | Lines | Commit |
| --- | --- | ---: | ---: | --- |
| Symbol-native store spec | `docs/PHASE3_SYMBOL_NATIVE_STORE_SPEC.md` | 10,079 B | — | `827cf1cb3` |
| Pure-GS 64-shard Merkle-DAG contract | `std/symbol_store.gs` | 13,146 B | 231 | `827cf1cb3` / `f5c23c000` |
| Store contract verifier | `scripts/test-phase3-symbol-store.py` | 14,943 B | 367 | `827cf1cb3` |
| Multi-process benchmark & report | `scripts/bench-phase3-symbol-store.py`, `docs/PHASE3_LIVE_BENCHMARK.md` | 18,915 B | 512 | `2f0db787b` |
| Sharded txlog crash/replay recovery gate | `scripts/test-phase3-txlog-recovery.py` | 21,915 B | 527 | `e6278e0d5e34` |
| Minimal CLI wrapper (`query`, `patch`, `replay`) | `scripts/gs-symbol-store.py` | 27,819 B | 755 | this commit |

## Benchmark SLA (`1,000` tx Live Multi-Process)

Host: `de3` (`16` vCPU, `8` concurrent worker processes, temporary `/tmp/gs_store_bench_*` removed in `finally:`).

| Tier | Workload | Ops | p50 (ms) | p95 (ms) | p99 (ms) | Throughput (ops/s) | SLA (`< 50 ms` p95) |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| `100` tx | `gs patch` | 100 | 7.802 | 20.602 | 24.345 | — | PASS |
| `100` tx | `gs query` | 20 | 0.178 | 0.307 | 5.514 | — | PASS |
| `100` tx | Combined | 120 | 7.304 | 19.620 | 24.345 | 833.0 | PASS |
| `1,000` tx | `gs patch` | 1,000 | 8.169 | **16.744** | 25.519 | — | PASS |
| `1,000` tx | `gs query` | 200 | 0.160 | 1.009 | 2.499 | — | PASS |
| `1,000` tx | Combined | 1,200 | 7.622 | 15.868 | 25.229 | **1,021.5** | PASS |

Switching from a flat DAG snapshot (`103.109 ms` p95 / `197.5 ops/s`) to the 64-shard Merkle-DAG (`objects/shard/<hh>/<sha256>`) yielded `6.2x` lower patch p95 latency and `5.2x` higher combined throughput.

## Recovery & CLI Verification Results

- **`scripts/test-phase3-txlog-recovery.py`**: `PASS` — `shards_covered=64`, `total_tx_replayed=112`, `reconstructed_global_root=629716315`, `matches_pre_crash_root=true`, `gs_parity_checks=7` (`validate_ok=0`, `validate_gap_313=313`, `validate_shard_311=311`, `replay_ok=0`, `replay_seq_313=313`, `replay_stale_304=304`), `negative_pass=8` (truncated/corrupt/gap/dup -> `313`, stale root -> `304`, bad shard -> `311`, missing shard obj -> `306`, tampered shard obj -> `302`), `elf_in_git=0`.
- **`scripts/gs-symbol-store.py --self-test`**: `GS_SYMBOL_STORE_SELFTEST PASS=19/19 FAIL=0` (temp dir in `/tmp/` cleaned in `finally:`). Covers `query`, `patch` (including idempotent duplicate), `replay --rebuild-refs` crash recovery after deleting `refs/main` and `objects/dag`, and fail-closed error codes `301..313`.
- **`scripts/gs-test-all.sh --dry-run`**: `SUMMARY: PASS=20 FAIL=0` (dynamically includes `test-phase3-symbol-store.py` and `test-phase3-txlog-recovery.py`).
- **`scripts/check-phase0-moratorium.sh`**: `PHASE0_MORATORIUM_OK`, `elf_files=0`.

## Closeout Status

Phase 3 64-shard `.gs-store/` contract, live `1,000` tx benchmark, txlog crash/replay recovery gate, and `scripts/gs-symbol-store.py` CLI wrapper are complete and closed on `origin/main`.
