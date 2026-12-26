# Collective Symbol-Level Transaction Benchmark: Per-Shard Atomic Heads & Epoch Snapshots (100 -> 1,000 tx)

**Task:** `GS-MASTER-COLLECTIVE-TX-EPOCH-1000`  
**Follow-up To:** `GS-MASTER-COLLECTIVE-TX-SHARD-LOCAL-CAS-100` (`origin/main @ a1c2047bf034`, `docs/COLLECTIVE_TX_SHARD_LOCAL_CAS_100_REPORT.md`)  
**Host:** `de3` (isolated `/tmp/gs_collective_tx_*` dirs removed in `finally:`)  
**Modified Files:**
- `scripts/gs-symbol-store.py` (decoupled single-shard commit path from global `cas.lock` into per-shard atomic heads `refs/shards/shard-XX` with `acquire_shard_locks`, added `snapshot` / `cmd_snapshot_epoch` batched Merkle root flush to `refs/main`, live overlay reads in `cmd_query` / `load_effective_dag`, `--commit-mode {auto,shard_head,global}`, thread-safe temp paths, and `refs/shards/` rebuild on `replay --rebuild-refs`; self-test `PASS=20/20 FAIL=0`)
- `scripts/bench-collective-tx-20.py` (added `1000tx` tier across all 64 shards in shard-wave parallel batches, `shard_head` fast path for disjoint single-symbol transactions, global CAS kept for multi-shard signature batches, epoch snapshot timing, `refs/shards/` wipe in crash-recovery replay verification, and `--no-1000` flag)

## 1. Architecture Summary

1. **Per-shard atomic heads (`refs/shards/shard-XX`)**: Single-symbol disjoint patches (`commit_mode=shard_head`, or `auto` when `expected_root is None` and `len(shard_locks) == 1`) acquire only `locks/shard-XX.lock` and never touch global `cas.lock`, `objects/dag/`, or `refs/main`.
2. **Global CAS preserved for multi-shard signature batches**: Transactions with `len(shard_locks) > 1`, explicit `expected_root`, or `commit_mode=global` acquire `cas.lock` in ascending shard order, overlay all atomic shard heads via `load_effective_dag`, and update both `refs/shards/shard-XX` and `refs/main`.
3. **Batched/epoch Merkle root snapshots (`snapshot` / `cmd_snapshot_epoch`)**: Acquires only `cas.lock`, reads the 64 atomic shard heads, writes one `objects/dag` object, and atomically replaces `refs/main` with an incremented `epoch_seq`.
4. **Thread-safe temp files & crash recovery**: All atomic writes use `_tmp_path` (`pid.tid`). `replay --rebuild-refs` reconstructs `objects/dag`, `refs/main`, and all non-empty `refs/shards/shard-XX` heads after deleting all three.

## 2. Benchmark Results (`shard_local` + Per-Shard Atomic Heads)

| Metric | 6-tx | 20-tx | 100-tx | 1,000-tx |
|---|---:|---:|---:|---:|
| Base symbols | 20 | 40 | 140 | 1,100 |
| Transaction mix (`disj/div/stale/sig/rb`) | 2/1/1/1/1 | 10/3/2/3/2 | 64/15/10/3/8 | 640/150/100/3/107 |
| False cross-shard retries | **`0`** | **`0`** | **`0`** | **`0`** |
| Conflict detection (`FP`/`FN`) | **`100.0%`** (`3/3`, 0/0) | **`100.0%`** (`7/7`, 0/0) | **`100.0%`** (`33/33`, 0/0) | **`100.0%`** (`357/357`, 0/0) |
| Proof-carry preserved (witness `1430931705`) | `14/20` | `20/40` | `54/140` | `303/1100` |
| Impacted & re-verified (`PRC1` `1,714 B`) | `6` | `20` | `86` | `797` |
| Atomic `txlog` replay records | `26` | `60` | `226` | `1,897` |
| Merkle root (`replay == rebuild`) | `792253703` | `869468214` | `231583238` | `1247439373` |
| Idempotent retry & rollback | `PASS` | `PASS` | `PASS` | `PASS` |
| Epoch snapshot (`ms`) | `3.241` | `6.396` | `4.501` | `12.397` |
| Wall time (`ms`) | `825.59` | `1,307.82` | `2,524.69` | `18,849.71` |
| Latency `p50` / `p95` / `max` (`ms`) | `10.096` / `52.74` / `52.74` | `19.812` / `30.122` / `32.596` | `21.049` / `41.225` / `47.004` | `24.403` / `85.194` / `201.058` |
| Throughput (`tx/s`, incl. compile/verify) | `7.3` | `15.3` | `39.6` | **`53.1`** |

*Comparison vs prior global-`cas.lock` `100-tx` baseline (`a1c2047bf034`):* `p50` latency dropped from `63.778 ms` to `21.049 ms` (`3.0x` lower), `p95` from `112.013 ms` to `41.225 ms` (`2.7x` lower), wall time from `2,853.36 ms` to `2,524.69 ms`, and throughput rose from `35.0 tx/s` to `39.6 tx/s` (and `53.1 tx/s` at `1,000 tx`).

*Note on `dirty_shards_flushed`:* In the benchmark flow, the 3 multi-shard `dependent_sig_change` commits run on the global CAS path immediately before `cmd_snapshot_epoch`, flushing any pending shard heads into `refs/main` automatically; `cmd_snapshot_epoch` then verifies a clean epoch snapshot commit in `3.241–12.397 ms`.

## 3. Reproducibility

```sh
python3 scripts/gs-symbol-store.py --self-test
python3 scripts/bench-collective-tx-20.py --cas-mode shard_local
```
