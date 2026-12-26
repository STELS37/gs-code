# Phase 3 Live Multi-Process Benchmark Report (`.gs-store/`)

**Task:** `GS-REV-PHASE3-LIVE-BENCHMARK-1000TX`  
**Base Spec:** `827cf1cb306e` (`docs/PHASE3_SYMBOL_NATIVE_STORE_SPEC.md`, `std/symbol_store.gs`, `scripts/test-phase3-symbol-store.py`)  
**Harness:** `scripts/bench-phase3-symbol-store.py`  
**Host:** `de3` (`16` vCPU, `8` concurrent worker processes, real temporary `/tmp/gs_store_bench_*` removed in `finally:`)  
**Result:** **PASS** (`p95 < 50 ms` on both `100` tx and `1,000` tx tiers)

---

## 1. Latency & Throughput Results (64-Shard Merkle-DAG)

Each tier interleaves `N` concurrent disjoint `gs patch` writes (immutable `objects/sym/` written lock-free; single shard + fixed-size root swapped under `locks/cas.lock` advisory `fcntl.flock` + atomic `os.replace` on `refs/main` + sharded `txlog/` append) with `20%` lock-free `gs query` reads.

| Tier | Workload | Ops | p50 (ms) | p95 (ms) | p99 (ms) | Max (ms) | Throughput (ops/s) | vs `<50 ms` p95 |
|---|---|---:|---:|---:|---:|---:|---:|---|
| **`100` tx** | `gs patch` | `100` | `7.802` | `20.602` | `24.345` | `36.951` | — | **PASS** |
| **`100` tx** | `gs query` | `20` | `0.178` | `0.307` | `5.514` | `5.514` | — | **PASS** |
| **`100` tx** | Combined | `120` | `7.304` | `19.620` | `24.345` | `36.951` | `833.0` | **PASS** |
| **`1,000` tx** | `gs patch` | `1,000` | `8.169` | `16.744` | `25.519` | `31.528` | — | **PASS** |
| **`1,000` tx** | `gs query` | `200` | `0.160` | `1.009` | `2.499` | `4.340` | — | **PASS** |
| **`1,000` tx** | Combined | `1,200` | `7.622` | `15.868` | `25.229` | `31.528` | `1,021.5` | **PASS** |

---

## 2. Architectural Finding: Flat DAG vs 64-Shard Merkle-DAG

Running the live multi-process disk + `flock` benchmark immediately exposed an `O(N)` lock-hold bottleneck in the initial flat DAG snapshot layout:

| Metric (`1,000` tx) | Flat DAG Snapshot | 64-Shard Merkle-DAG | Improvement |
|---|---:|---:|---:|
| `gs patch` p50 | `42.877 ms` | `8.169 ms` | `5.2x` faster |
| `gs patch` p95 | `103.109 ms` (FAIL) | `16.744 ms` (PASS) | `6.2x` faster |
| `gs patch` p99 | `130.928 ms` | `25.519 ms` | `5.1x` faster |
| Combined throughput | `197.5 ops/s` | `1,021.5 ops/s` | `5.2x` higher |

Moving to 64 content-addressed shard objects (`objects/shard/<hh>/<sha256>`) ensures each single-symbol patch only rewrites one small shard object and the fixed-size 64-slot root DAG object inside `locks/cas.lock`, keeping `p95` flat as symbol count grows (`20.602 ms` @ `100` tx vs `16.744 ms` @ `1,000` tx).

---

## 3. Integrity & Conflict Checks

| Check | `100` tx | `1,000` tx |
|---|---|---|
| Merkle-DAG SHA-256 & recomputed root integrity | **PASS** | **PASS** |
| Manual manifest files in `.gs-store/` | `0` | `0` |
| Disjoint patch commutativity (two random arrival orders) | **PASS** (root `1131493083`) | **PASS** (root `797544`) |
| Idempotent duplicate convergence (`rc=0`) | `4/4` | `4/4` |
| Divergent same-base blocked (`rc=305`) | `3/3` | `3/3` |
| Stale CAS blocked (`rc=304`) | `3/3` | `3/3` |
| Temp directory cleanup (`/tmp/gs_store_bench_*`) | **PASS** | **PASS** |
