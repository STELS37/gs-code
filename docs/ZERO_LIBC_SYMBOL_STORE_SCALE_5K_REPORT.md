# Zero-Libc Pure-GS Symbol Store Engine — 1k -> 5k Scaling & Crash Recovery Report

- **Task**: `GS-MASTER-SYMSTORE-SCALE-10K-AND-CI-GUARD`
- **Baseline**: `2fff639a5e5c` (`gs_symstore_engine.elf`, 70,397 B, `sha256: 25dc2f0fe6eb97d81a3f6adca6daa32449933c707c017e55e44a28fb03f9d561`, 4 MiB flat `mmap` arena, 64 shards × 256 slots = 16,384 symbols)
- **Workload**: 16 concurrent threads over thread-safe `serve <store>` pipe client, disjoint single-shard updates (~65%) + fail-closed conflict/invariant probes (~35%: `303`, `304`, `305`, `308`, `312`), mid-epoch `SIGKILL` crash at `tx/2` before `SNAPSHOT`, restart + `REPLAY 1`, then epoch 2, final `REPLAY 0` == `REPLAY 1` == live `QUERY_ROOT` == `SNAPSHOT`.

## Scaling Curve (`1,000 -> 2,000 -> 5,000` Concurrent Transactions, Isolated `/tmp/`)

| Scale (tx) | Base Syms | Seed (ms) | Tx Wall excl. rec (ms) | Throughput (tx/s) | p50 (ms) | p95 (ms) | p99 (ms) | SIGKILL Recovery (ms) | WAL Bytes | WAL Cap % (`2 MiB`) | Max Shard Slots | RSS (KiB) | Retries | Conflicts | FP/FN | Merkle Root |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1,000 | 1,000 | 783.11 | 961.95 | **1,039.6** | 13.899 | 26.772 | 33.876 | 410.02 | 104,358 | 4.98% | 16/256 | 1,136 | 0 | 350/350 (100%) | 0/0 | `2060768423` |
| 2,000 | 2,000 | 2,043.69 | 3,757.30 | **532.3** | 26.882 | 58.142 | 104.759 | 1,116.45 | 211,048 | 10.06% | 32/256 | 2,132 | 0 | 700/700 (100%) | 0/0 | `598145469` |
| 5,000 | 5,000 | 6,811.69 | 12,022.08 | **415.9** | 35.211 | 74.129 | 95.140 | 5,935.75 | 533,102 | 25.42% | 79/256 | 1,132 | 0 | 1,750/1,750 (100%) | 0/0 | `408832120` |

**Result**: `SCALE_STRESS_1K_5K=PASS` — zero overflows, zero crashes, zero false cross-shard retries, 100.0% conflict detection (`FP=0, FN=0`), exact mid-epoch `SIGKILL` recovery, and exact `REPLAY 0 == REPLAY 1 == QUERY_ROOT == SNAPSHOT` parity at 1k, 2k, and 5k.

## Exact Architectural Boundaries (1k -> 5k -> 10k+)

1. **Super-linear replay/write latency (`1,039.6 -> 415.9 tx/s`, recovery `410 -> 5,936 ms`)**: `find_sym_step` and `collect_hash_step` linearly scan all 256 slots per shard on every mutation/replay, and the Python client serializes 16 threads through one pipe mutex.
2. **WAL read cap (`2,097,150 B` single `sys_read`)**: `cmd_replay_fn` reads the WAL in a single `sys_read(fd, b + 1081344, 2097150)` with no EOF loop. At ~64.6 B/record (`533,102 B` for 8,250 records at 5k), 5k uses **25.42%** of the cap; silent truncation begins around **~32,400 WAL records** (before the `iterate(replay_one_rec, 32768)` loop limit).
3. **Shard slot cap**: 64 shards × 256 slots = **16,384** symbols (`79/256` max = 30.9% full at 5k base symbols).
4. **Serve-loop cap**: `iterate(serve_one_step, 100000, b2)` caps one `serve` process at 100,000 commands.

## CI Guard Decision (`ci/mandatory-checks.json`)

**NOT registered** in `ci/mandatory-checks.json` (49 total checks, 6 existing symbol-store checks: `test-phase3-symbol-store`, `test-phase3-txlog-recovery`, `gs-symbol-store-selftest`, `test-phase3-gs-cli-wiring`, `bench-collective-tx-20`, `test-native-symstore-parity`).
- Prebuilt `.elf` binaries are not kept in `origin/main`: `gs_symstore_engine.elf` is absent from `origin/main` (only recoverable from `2fff639a5e5c`), and `gs_symstore_dag.elf` is built on demand into `.gs-cache/cas/` via `tools/gs-symbol-store/build.sh`.
- `scripts/bench-zero-libc-engine-1000.py` fails immediately with `FileNotFoundError: .../gs_symstore_dag.elf` without pre-staging both ELFs. Wiring it requires an on-demand CAS build hook first.

## Hash Index & WAL EOF Loop Update (`GS-MASTER-SYMSTORE-HASH-INDEX-AND-WAL-EOF`)

- **Binary**: `gs_symstore_engine.elf` (`75,597 B`, `DET=true` 2/2 bit-exact under `env -i`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `sha256: 11f27281dc477b1417c77a1837f791dd88851a5c004c7d50a8e49f5a9225aa22`, selftest `PASS 7`)
- **Changes**:
  1. `sym_hash_bucket` + open-addressing linear probing in `find_sym_in_shard` / `find_sym_step` (inline 2-probe fast path + early-stop fallback), preserving exact Merkle root and `100.0%` conflict detection (`FP=0, FN=0`).
  2. `wal_read_chunk_step` 64 KiB chunked read-to-EOF loop in `cmd_replay_fn` with 1-byte overflow probe at the `2,097,150 B` cap, fail-closed `rerr/eof/close` checks, and trailing unconsumed-byte check after `replay_one_rec` (`WAL_FAIL_CLOSED=PASS`: oversized & truncated WAL return `ERR 313`).
  3. `tools/gs-symbol-store/build.sh` builds both `gs_symstore_dag.elf` and `gs_symstore_engine.elf` deterministically under `env -i` into `$GS_CAS_DIR` (`.gs-cache/cas/`).
  4. `scripts/bench-zero-libc-engine-1000.py` adds `_resolve_elf()` on-demand build hook invoking `tools/gs-symbol-store/build.sh <name>` when prebuilt `.elf` files are absent.

| Scale (tx) | Seed (ms) | Tx Wall (ms) | Throughput (tx/s) | p50 / p95 / p99 (ms) | SIGKILL Recovery (ms) | WAL Bytes (%) | Max Slots | Conflicts | FP/FN | Retries |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1,000 | 1,067.20 | 1,200.90 | **832.7** | 17.598 / 33.164 / 43.020 | **354.26** (-13.6%) | 111,614 (5.32%) | 16/256 | 350/350 (100%) | 0/0 | 0 |
| 2,000 | 1,731.74 | 2,157.16 | **927.1** (+74.2%) | 16.097 / 27.162 / 31.031 | **807.65** (-27.7%) | 225,703 (10.76%) | 32/256 | 700/700 (100%) | 0/0 | 0 |
| 5,000 | 5,691.17 | 9,983.80 | **500.8** (+20.4%) | 29.346 / 52.748 / 70.615 | **5,175.07** (-12.8%) | 570,044 (27.18%) | 79/256 | 1,750/1,750 (100%) | 0/0 | 0 |
