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

## Incremental Per-Shard Sorted Root Cache & WAL Replay Fast Path (`GS-SYMSTORE-INCR-ROOT-AND-CI`)

- **Evaluation of `sym_hash_bucket` persistence**: `sym_hash_bucket(sym_id)` is a pure stateless 3-op deterministic hash function (`((norm_hash(sym_id) * 40503) >> 8) & 255`); persisting it separately would add disk I/O with zero lookup benefit. The real bottleneck was `compute_shard_root_fn` scanning all 256 shard slots and running O(k²) insertion sort on every `PATCH` and every `replay_one_rec`.
- **Change (`tools/gs-symbol-store/gs_symstore_engine.gs`)**:
  - Added per-shard sorted hash multiset cache `sarr_base(sid)` in the existing unused 128 KiB tail of the 4 MiB `mmap` arena (`3276800..3407871`, 64 × 256 × 8 B) and `compute_shard_root_incr(b, sid, old_cnt, is_new, old_h, new_h)` with early-exit `sarr_bubble_left` / `sarr_bubble_right` / `sarr_find_old` + `sarr_fold_step`.
  - Materialized `old_sym_h` into arena slot `480` before mutating slot bytes in `replay_one_rec` so pure-GS evaluation order is strictly preserved.
  - Added inline single-space whitespace fast path in `replay_next_int`.
  - Kept per-record `txlog_hash` chain checks, per-record `sroot != new_root` verification, EOF/tail check, and 1-byte overflow probe (`WAL_FAIL_CLOSED=PASS`, `ERR 313`).
- **Build & Determinism**:
  - `DET=true` 2/2, `INTERP=0 DYN_SEC=0 NEEDED=0`, size `80,525 B` (vs `75,597 B` @ `061f2681ab4b`)
  - `sha256=c25411f9e91dcfc1ecb3cb8cd215798c8fcb3ccf89bfb26e5c3fbcbc42809657`
  - `--self-test`: `PASS 7`
  - `WAL_FAIL_CLOSED_TAIL=ERR 313`
- **Benchmarks (exact Merkle root parity)**:
  - `scripts/bench-zero-libc-engine-1000.py --mode native`: `ZERO_LIBC_BENCH_1000=PASS`, `ROOT=1247439373`, `P50=0.67ms -> 0.538ms (-19.7%)`, `WALL=1191.24ms -> 1542.34ms` (concurrent host load; `TPS=839.5 -> 648.4`, `REPLAY=1897`, `REPLAY_EQ=PASS`, `RB=PASS`, `IDEM=PASS`, `P33_ROUTING=3/3`).
  - Alternating A/B on `de3` (`BASE` @ `061f2681ab4b` vs `NEW`):
    - `N=2000` (`ROOT=153824944`): `REPLAY` `691.1ms` mean (`842.2`/`540.0`) -> `390.4ms` mean (`354.2`/`426.5`, **-43.5%, 1.77x faster**); isolated run `517.97ms -> 317.47ms` (**-38.7%, 1.63x**).
    - `N=5000` (`ROOT=349806933`): `TX` `5794.1ms (863.0 tx/s)` -> `4855.7ms (1029.7 tx/s, +19.3%)`; `REPLAY` `1647.4ms` -> `706.5ms` (**-57.1%, 2.33x faster**); isolated run `1337.98ms -> 700.47ms` (**-47.6%, 1.91x**).

## Binary Snapshot Checkpoint & WAL Compaction (`GS-SYMSTORE-SNAPSHOT-CHECKPOINT-AND-WAL-COMPACTION`)

- **Binary**: `gs_symstore_engine.elf` (`114,493 B`, `DET=true` 2/2 under `env -i`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `sha256=02a8b7a22e64f8adc0fcd375491e28a866cc58366d20981b9e6e3203a7bfd63a`, `--self-test`: `PASS 7`).
- **Format (`<store>/refs/snapshot.bin`, `GSNP` v1)**:
  - 64-byte header (`magic=1196641872`, `version=1`, monotonic `epoch`, `num_shards=64`, `total_syms`, `global_root`, `payload_bytes`, `hdr_checksum`).
  - 2,560-byte shard table (`64 × 40 B`: `sroot`, `sseq`, `scnt`, `schain`, `sflags=0`).
  - Compact live-only symbol records (`total_syms × 56 B`).
  - 16-byte trailer (`payload_checksum`, `end_magic=1196639556`).
- **Durability & Fail-Closed Guarantees**:
  - `write_atomic_buf` upgraded to chunked `write_all_loop_step` + `sys_fsync(fd)` + `sys_close(fd)` + `sys_rename(tmp, final)` (unlinks `.tmp` on any failure).
  - `SNAPSHOT` (backward-compatible `OK <root> <flushed_shards>`) and new `COMPACT` (`OK <root> <epoch> <total_syms> <snap_bytes>`) write `snapshot.bin`, then atomically rotate `txlog/engine.wal` to `0 B`.
  - `load_binary_snapshot_fn` verifies header/trailer magic, version, bounds, `hdr_checksum`, `payload_checksum`, per-shard computed Merkle root, and global Merkle root (`ERR 313` on any truncation/corruption).
  - Streaming delta WAL replay (`wal_stream_step`, 64 KiB chunks with tail carry-over) **removes the `2,097,150 B` cap** (verified `2,400,568 B` WAL replayed cleanly) and skips already-checkpointed `seq <= shard_meta[sid].sseq` records after verifying `txlog_hash` chain (idempotent recovery if `SIGKILL` occurs between snapshot rename and WAL rotation).
- **Verification**:
  - `scripts/bench-zero-libc-engine-1000.py --mode native`: `ZERO_LIBC_BENCH_1000=PASS`, `ROOT=1247439373` (exact parity), `REPLAY=0`, `REPLAY_EQ=PASS`, `RB=PASS`, `IDEM=PASS`, `P33_ROUTING=3/3`, `CONFLICT=100.0% (357/357 FP=0 FN=0)`.
  - `WAL_FAIL_CLOSED=PASS` (`11/11` corruption/truncation cases -> `ERR 313`).
  - `TEST_COMPACT=PASS`, `TEST_DELTA_AND_SIGKILL=PASS`, `TEST_MID_COMPACT_IDEMPOTENT=PASS`, `TEST_STREAM_OVER_2MIB=PASS` (`2,400,568 B`).
- **Snapshot + Delta Recovery Benchmarks (`N=5000` & `N=10000`)**:

| Scale (syms) | Full WAL (B) | Binary Snap (B) | Compact (ms) | Full Replay (ms) | Snap-only Replay (ms) | Snap + 100 Delta after SIGKILL (ms) | Merkle Root |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 5,000 | 313,930 | 282,640 (-10.0%) | 17.2 | 706.0 | **129.9 (5.44x)** | **119.3 (5.92x)** | `1866897142` / `205509003` |
| 10,000 | 640,131 | 562,640 (-12.1%) | 29.6 | 1,824.4 | **336.1 (5.43x)** | **462.8 (3.94x)** | `1148290436` / `1625758333` |

## Multi-Epoch Soak (N=5000 / N=10000) & Verified Snapshot Fast-Path (`GS-SYMSTORE-SCALE-10K-AND-MULTI-EPOCH-SOAK`)

- **Engine Binary**: unchanged `gs_symstore_engine.elf` (`114,493 B`, `DET=true` 2/2 under `env -i`, `sha256=02a8b7a22e64f8adc0fcd375491e28a866cc58366d20981b9e6e3203a7bfd63a`).
- **Bottleneck Found & Fixed (`scripts/gs-symbol-store.py`)**:
  - One-shot read-only CLI calls (`query --root` / `query --shard-id`) spawned `gs_symstore_engine.elf` and ran a full `REPLAY 0` even when `refs/snapshot.bin` was fresh and `txlog/engine.wal` was `0 B` (`220.2 ms` p50 at `N=5000`, `460.3 ms` p50 at `N=10000`).
  - Added `_try_read_snapshot_fast(store_root, shard_id=None)` invoked for `query` when `sym_id is None`, `txlog/engine.wal` is empty (`0 B`), and `refs/snapshot.bin` exists. It performs fail-closed validation of file length, `GSNP` v1 header/trailer magic, version, `num_shards=64`, `epoch`, `total_syms`, `payload_bytes`, `hdr_checksum`, and full payload checksum over all `plen // 8` int64 words (`norm_hash`/`mix_step`, `ERR 313` on any corruption/truncation), returning `fast_path: "snapshot_verified"` with `engine: "native"`. Falls through to `NativeShardEngine` + `replay()` whenever `txlog/engine.wal > 0 B` or `snapshot.bin` is absent.
- **5-Epoch Crash-Recovery Soak (end-to-end via `scripts/gs-symbol-store.py` + `NativeShardEngine`, `SIGKILL` + reload before epochs 2..5, `delta=100 syms/epoch`)**:

| Scale | Epoch | Syms | Delta WAL (B) | Tx (ms) | Tx/s | Reload (ms) | Compact (ms) | Snap (B) | Merkle Root | RSS (KiB) |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 5,000 | 1 | 4,600 | — | 12,069.2 | 381.1 | — | 178.5 | 260,240 | `1192646360` | 1,560 |
| 5,000 | 2 | 4,700 | 7,074 | 399.1 | 250.6 | 130.7 | 28.0 | 265,840 | `1424844852` | 2,308 |
| 5,000 | 3 | 4,800 | 7,091 | 319.8 | 312.7 | 108.7 | 19.6 | 271,440 | `1485245749` | 4,224 |
| 5,000 | 4 | 4,900 | 7,080 | 295.8 | 338.0 | 109.6 | 29.7 | 277,040 | `1951358132` | 4,228 |
| 5,000 | 5 | 5,000 | 7,081 | 372.4 | 268.5 | 157.3 | 25.1 | 282,640 | `1567451318` | 4,224 |
| 10,000 | 1 | 9,600 | — | 27,568.5 | 348.2 | — | 113.8 | 540,240 | `285620593` | 4,228 |
| 10,000 | 2 | 9,700 | 7,147 | 232.0 | 431.1 | 364.4 | 27.1 | 545,840 | `1451499204` | 2,308 |
| 10,000 | 3 | 9,800 | 7,179 | 326.6 | 306.2 | 355.8 | 27.9 | 551,440 | `664337611` | 2,304 |
| 10,000 | 4 | 9,900 | 7,194 | 237.4 | 421.2 | 397.3 | 26.8 | 557,040 | `980517378` | 4,228 |
| 10,000 | 5 | 10,000 | 7,183 | 234.3 | 426.8 | 355.9 | 29.9 | 562,640 | `909446837` | 4,224 |

- **Stability**: Zero `epoch` drift (`final_epoch=5` in both scales), flat bounded RSS across epochs 3..5 (`4,224–4,228 KiB`), 100% Merkle root parity across all 5 epochs vs baseline (`N=5000: 1567451318`, `N=10000: 909446837`), in-process 3-symbol query `0.58 ms` (`N=5000`) / `0.52 ms` (`N=10000`).
- **One-Shot CLI Read-Only Query Latency (`WAL=0 B`, 10-call p50 / mean)**:

| Scale | Metric | Baseline (full `REPLAY 0`) | After (`snapshot_verified`) | Speedup |
| ---: | :--- | ---: | ---: | ---: |
| 5,000 | `query --root` p50 / mean | 220.2 ms / 222.7 ms | **68.1 ms / 66.5 ms** | **3.23x / 3.35x** |
| 5,000 | `query --shard-id` p50 / mean | 213.5 ms / 219.8 ms | **67.6 ms / 67.6 ms** | **3.16x / 3.25x** |
| 10,000 | `query --root` p50 / mean | 460.3 ms / 458.6 ms | **79.1 ms / 80.1 ms** | **5.82x / 5.73x** |
| 10,000 | `query --shard-id` p50 / mean | 421.9 ms / 428.8 ms | **72.7 ms / 73.6 ms** | **5.80x / 5.83x** |

- **Verification**:
  - `FASTPATH_FAIL_CLOSED=PASS` (valid `query --root` and `query --shard-id 1` return `fast_path: "snapshot_verified"`; 1-byte payload flip and trailer flip both exit non-zero with `ERR 313`).
  - `GS_SYMBOL_STORE_SELFTEST PASS=27/27 FAIL=0`.
  - `test-symstore-snapshot-ci.py`: `SYMSTORE_SNAPSHOT_CI=PASS stream_wal_bytes=2200056 stream_ms=3643.5 full_1k_ms=134.6 snap_1k_ms=15.2 speedup=8.88x`.

## Universal Consumer SDK, `query --sym-id` Fast-Path & Shard Health Audit (`GS-SYMSTORE-UNIVERSAL-CONSUMER-SDK-AND-SHARD-HEALTH`)

- **Engine Binary**: unchanged `gs_symstore_engine.elf` (`114,493 B`, `DET=true` 2/2 under `env -i`, `sha256=02a8b7a22e64f8adc0fcd375491e28a866cc58366d20981b9e6e3203a7bfd63a`).
- **Changes (`scripts/gs-symbol-store.py`)**:
  - Unified `_read_verified_snapshot()` and `_try_read_snapshot_fast(store_root, shard_id=None, sym_id=None)` covering `--root`, `--shard-id`, and `--sym-id` when `txlog/engine.wal == 0 B` and `refs/snapshot.bin` is intact. For `--sym-id`, computes exact shard slice offset via `sum(scnt[:sid]) * 56` and scans only that shard's `scnt[sid]` records (`O(scnt)`), returning exact `NativeShardEngine.query_sym()` schema + `fast_path: "snapshot_verified"` (or `ERR_DANGLING_EDGE=306` if missing).
  - Added read-only `health` / `audit` subcommand (`--strict` exits `313` / POSIX `57` on integrity failure): validates `GSNP` v1 snapshot, streams and checks every `txlog/engine.wal` line (`12` fields + `txlog_hash` chain), reports 64-shard distribution (`min/max/avg`, `max_slot_pct`, `skew_ratio`), and computes `compact_recommended` + `compact_reasons`.
  - Added reusable `SymbolStoreClient` Python SDK (`session()`, `query_root()`, `query_shard()`, `query_sym()`, `compact()`, `health()`).
- **Real `.gs` Corpus Integration (`tools/gs-symbol-store/*.gs` + `std/*.gs`, 265 files, 500 symbols via `SymbolStoreClient`)**:
  - Index + `compact()`: `1,300.9 ms`, `snapshot.bin`: `30,640 B`, `shards`: `64/64` non-empty (`min=2`, `max=15`, `avg=7.81`, `max_slot_pct=5.9%`, `skew_ratio=1.92`).
  - Parity: `25/25` real symbols exact match vs `NativeShardEngine.query_sym()`, missing symbol -> `ERR 306`, delta WAL auto-disables fast-path, tampered WAL / snapshot fail closed with `--strict` exit `57` (`313 & 0xFF`).
- **`N=5000` `query --sym-id` Fast-Path Benchmark**:
  - `snapshot.bin`: `282,640 B`, `shards`: `64/64` (`min=78`, `max=79`, `avg=78.12`, `max_slot_pct=30.9%`, `skew_ratio=1.01`).
  - Forced `NativeShardEngine` + `replay()` p50: `159.4 ms` -> CLI `snapshot_verified` p50: **`60.2 ms` (`2.65x`)**, in-process `SymbolStoreClient.query_sym()` p50: **`5.9 ms` (`27.0x`)**.
- **Checks**:
  - `SDK_HEALTH_VERIFY=PASS`, `GS_SYMBOL_STORE_SELFTEST PASS=27/27 FAIL=0`.
  - `test-symstore-snapshot-ci.py`: `SYMSTORE_SNAPSHOT_CI=PASS stream_wal_bytes=2200056 stream_ms=3381.2 full_1k_ms=120.7 snap_1k_ms=17.0 speedup=7.09x`.
