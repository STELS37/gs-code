# Zero-Libc Pure-GS Symbol Store Engine — 1,000-tx Benchmark Report

- **Task**: `GS-MASTER-SYMBOL-STORE-ZERO-LIBC-ENGINE`
- **Engine**: `tools/gs-symbol-store/gs_symstore_engine.gs` -> `gs_symstore_engine.elf` (70,397 B, `det=1`, `zero_libc=1`, `sha256: 25dc2f0fe6eb97d81a3f6adca6daa32449933c707c017e55e44a28fb03f9d561`)
- **Phase 3.3 Router**: `tools/gs-symbol-store/gs_symstore_dag.gs` (`5da7b2245`, `sha256: d195f4e438243544b01c58e7cab77e6d3ea7a90d9da805627c091858b4fb4d9f`)
- **Harness**: `scripts/bench-zero-libc-engine-1000.py`
- **CLI Integration**: `scripts/gs-symbol-store.py` (`NativeShardEngine` + `--engine auto|native|python`, `--self-test` `PASS=20/20 FAIL=0`)

## Architecture

`gs_symstore_engine.gs` replaces per-transaction `python3`/JSON overhead on the single-shard hot path with a persistent zero-libc pure-GS engine (`serve <store>` stdin/stdout protocol):

- 4 MiB flat `mmap` arena, 64 shards × 256 slots = 16,384 concurrent symbols.
- Exact `HASH_MOD=2147483647`, `HASH_MUL=65599`, `GENESIS_ROOT=1`, `MAX_ARITY=6`, `EFF_ALL_MASK=127` math parity with `scripts/gs-symbol-store.py` and `std/symbol_store.gs`.
- Fail-closed error codes `0`, `301`..`313`.
- Atomic shard-head persistence (`refs/shards/shard-XX`), epoch snapshot (`refs/main`), and append-only chained WAL (`txlog/engine.wal`).
- Full CLI compatibility and global CAS retained for multi-shard signature batches (`--shard-locks`, `--edge-dsts`, `--commit-mode global`, `--expected-root`).

## 1,000-tx Benchmark Results (`1,100` Base Symbols, Isolated `/tmp/`)

| Metric | Prior Baseline (`65e9a2fe49e0`) | Python CLI (Same-Host Re-run) | Native Zero-Libc Pure-GS Engine | Speedup vs Baseline | Speedup vs Python |
| --- | ---: | ---: | ---: | ---: | ---: |
| Wall Time (ms) | 18,849.71 | 13,534.15 | **1,260.44** | **14.96x** | **10.74x** |
| Throughput (tx/s) | 53.1 | 73.9 | **793.4** | **14.94x** | **10.74x** |
| Latency p50 (ms) | 24.403 | 7.550 | **0.649** | **37.60x** | **11.63x** |
| Latency p95 (ms) | 85.194 | 28.748 | **2.089** | **40.78x** | **13.76x** |
| Latency p99 (ms) | — | 47.242 | **4.968** | — | **9.51x** |
| Merkle Root | `1247439373` | `1247439373` | `1247439373` | EXACT | EXACT |

## Correctness & Safety Checks

| Check | Python CLI | Native Engine |
| --- | --- | --- |
| False Cross-Shard Retries | `0` | `0` |
| Conflict Detection | `100.0% (357/357, FP=0, FN=0)` | `100.0% (357/357, FP=0, FN=0)` |
| Proof-Carry Preserved (`PRC1`) | `303/1100` | `303/1100` |
| Replay Records | `1897` | `1897` |
| Replay == Rebuild Merkle Root | `PASS` | `PASS` |
| Rollback & Idempotent Retry | `PASS` | `PASS` |
| Phase 3.3 Semantic-Invariant Routing (`5da7b2245`) | `3/3` | `3/3` |
| `scripts/gs-symbol-store.py --self-test` | `PASS=20/20 FAIL=0` | `PASS=20/20 FAIL=0` |
