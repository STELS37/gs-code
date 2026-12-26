# Collective Symbol-Level Transaction Benchmark: Shard-Local CAS (20 -> 100 tx)

**Task:** `GS-MASTER-COLLECTIVE-TX-SHARD-LOCAL-CAS-100`  
**Follow-up To:** `GS-MASTER-COLLECTIVE-TX-BENCH-6-TO-20` (`origin/main @ 7dc0c1e67`, `docs/COLLECTIVE_TX_BENCH_20_REPORT.md`)  
**Host:** `de3` (isolated `/tmp/gs_collective_tx_*` dirs removed in `finally:`)  
**Modified Files:**
- `scripts/gs-symbol-store.py` (added `--shard-id` query + `expected_shard_root` shard-local CAS on `cmd_patch` / CLI `patch`, keeping global `expected_root` CAS for multi-shard signature batches; self-test `PASS=20/20 FAIL=0`)
- `scripts/bench-collective-tx-20.py` (added `--cas-mode {shard_local,global,both}`, `100tx` tier across all 64 shards, and `--no-100` flag)

## 1. Benchmark Results (Global CAS vs Shard-Local CAS)

| Metric | 6-tx (`global`) | 6-tx (`shard_local`) | 20-tx (`global`) | 20-tx (`shard_local`) | 100-tx (`shard_local`) |
|---|---:|---:|---:|---:|---:|
| Base symbols | 20 | 20 | 40 | 40 | 140 |
| Transaction mix | 2/1/1/1/1 | 2/1/1/1/1 | 10/3/2/3/2 | 10/3/2/3/2 | 64/15/10/3/8 |
| False cross-shard CAS retries | `1` | **`0`** | `31` (prev report: `33`) | **`0`** | **`0`** |
| Conflict detection (`FP`/`FN`) | `100.0%` (`3/3`, 0/0) | **`100.0%`** (`3/3`, 0/0) | `100.0%` (`7/7`, 0/0) | **`100.0%`** (`7/7`, 0/0) | **`100.0%`** (`33/33`, 0/0) |
| Proof-carry preserved (witness `1430931705`) | `14/20` | `14/20` | `20/40` | `20/40` | `54/140` |
| Impacted & re-verified (`PRC1` `1,714 B`) | `6` | `6` | `20` | `20` | `86` |
| Atomic `txlog` replay records | `26` | `26` | `60` | `60` | `226` |
| Merkle root (`replay == rebuild`) | `792253703` | `792253703` | `869468214` | `869468214` | `231583238` |
| Idempotent retry & rollback | `PASS` | `PASS` | `PASS` | `PASS` | `PASS` |
| Wall time (ms) | `571.92` | `627.33` | `993.85` | `1,034.26` | `2,853.36` |
| Latency `p50` / `p95` / `max` (ms) | `5.861` / `17.661` / — | `14.299` / `24.856` / `24.856` | `11.252` / `23.629` / — | `16.115` / `69.693` / `72.397` | `63.778` / `112.013` / `135.42` |
| Throughput (`tx/s`, incl. compile/verify) | `10.5` | `9.6` | `20.1` | `19.3` | `35.0` |

*Mix order:* `disjoint / divergent / stale CAS / dependent sig change / rollback guard`.

Note: Running `100tx` with `--cas-mode global` fails closed after exhausting `max_retries=16` (`ERR_STALE_CAS`), confirming global root CAS cannot scale to 64-shard disjoint concurrent edits without shard-local CAS.

## 2. Mandatory Catalog Status

`python3 scripts/verify-mandatory-catalog.py` reported 1 uncatalogued script on disk:
- `scripts/test-cross-module-mutations.py` — **not tracked in `origin/main`** (untracked working-tree file only), so it was intentionally left out of `ci/mandatory-checks.json` to avoid breaking CI on clean checkouts.

## 3. Reproducibility

```sh
python3 scripts/gs-symbol-store.py --self-test
python3 scripts/bench-collective-tx-20.py --cas-mode shard_local
python3 scripts/bench-collective-tx-20.py --cas-mode global --no-100
```
