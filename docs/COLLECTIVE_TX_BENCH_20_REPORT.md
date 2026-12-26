# Collective Symbol-Level Transaction Benchmark (6 -> 20 tx)

**Task:** `GS-MASTER-COLLECTIVE-TX-BENCH-6-TO-20`  
**Pillar:** Master Plan P3 (Collective Development: symbol-level work on semantic root, `6 -> 20` tx)  
**Harness:** `scripts/bench-collective-tx-20.py` (`--json` supported)  
**Host:** `de3` (isolated `/tmp/gs_collective_tx_*` dirs removed in `finally:`)  
**Tools Exercised:**
- `scripts/gs-symbol-store.py` (64-shard `.gs-store/` Merkle-DAG, `fcntl.flock`, CAS, append-only `txlog/`)
- `scripts/pure-gs/gs_query.elf` (symbol & direct dependency extraction on real `.gs`)
- `scripts/pure-gs/gs_impact_cli.elf` (bidirectional caller/callee blast-radius on real `.gs`)
- `scripts/gs-proof-receipt.py` + `std/proof_receipt.gs` (compiled zero-libc `PRC1` proof-carry receipt, `1,714 B` ELF64)

## 1. Summary Table

| Metric | 6-tx tier (20 symbols) | 20-tx tier (40 symbols) |
|---|---:|---:|
| Transaction mix | 2 disjoint, 1 divergent, 1 stale CAS, 1 sig change, 1 rollback guard | 10 disjoint, 3 divergent, 2 stale CAS, 3 sig changes, 2 rollback guards |
| Conflict detection accuracy | **100.0%** (`3/3`, FP=0, FN=0) | **100.0%** (`7/7`, FP=0, FN=0) |
| Proof-carry preserved (untouched) | `14/20` (witness `1430931705`) | `20/40` (witness `1430931705`) |
| Impacted & re-verified (`PRC1` rc=0) | `6/20` | `20/40` |
| `PRC1` zero-libc ELF64 | `1,714 B` (`base_rc=0`, `after_rc=0`) | `1,714 B` (`base_rc=0`, `after_rc=0`) |
| Atomic `txlog` replay records | `26` | `60` |
| Merkle root (replay == rebuild) | `792253703` (match) | `869468214` (match) |
| Idempotent retry convergence | `PASS` | `PASS` |
| Rollback correctness | `PASS` (root unchanged) | `PASS` (root unchanged) |
| Total wall time (ms) | `629.79` | `1,262.47` |
| Per-op latency `p50` / `p95` / `max` (ms) | `9.097` / `22.499` / `22.499` | `10.943` / `30.420` / `54.048` |
| Global CAS retries | `1` | `33` |
| Throughput (`tx/s`, incl. compile/verify) | `9.5` | `15.8` |

## 2. Key Architectural Finding for `20 -> 100 -> 1,000` tx

- **Global `expected_root` CAS contention:** Disjoint symbol edits across separate shards still triggered **33 retries** across 10 concurrent edits (8 threads) in the 20-tx tier, vs **1 retry** in the 6-tx tier (2 concurrent edits).
- **Mitigation for next tier (`20 -> 100` tx):** Switch disjoint single-symbol transactions from global `expected_root` CAS to shard-local `expected_shard_root` CAS (already supported by the 64-shard layout in `scripts/gs-symbol-store.py`) and reserve global root CAS for cross-shard dependent signature batches.

## 3. Reproducibility

```sh
python3 scripts/bench-collective-tx-20.py
python3 scripts/bench-collective-tx-20.py --json
```
