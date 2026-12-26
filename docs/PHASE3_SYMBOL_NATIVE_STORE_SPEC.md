# Phase 3 Specification: Symbol-Native 64-Shard Merkle-DAG Store (`.gs-store/`)

**Status:** 64-Shard Core (`GS-REV-PHASE3-64SHARD-PURE-GS-CORE`, benchmark-verified after `2f0db787bf98`)  
**Moratorium Compliance:** Pure-GS contract & spec only (`0` `.elf` committed in Git; tested in `/tmp/` via `bootstrap/gs-seed.x86_64.elf`).

---

## 1. Objective

Replace file-level lockstep Git edits and hand-maintained manifests with a **64-shard content-addressed symbol-native Merkle-DAG store** (`.gs-store/`). Every function, type, law, witness, dependency edge, and shard bucket is addressed by its canonical content hash, enabling concurrent agent edits via `gs query` and `gs patch` with deterministic, conflict-free CAS commits.

Benchmark-verified concurrency envelope (`de3`, `8` worker processes, `2f0db787bf98`):
- **100 -> 1,000 parallel transactions** against a single `.gs-store/` root.
- **`< 50 ms` p95 SLA** per transaction commit:
  - `100` tx: `20.602 ms` p95 (`gs patch`), `0.307 ms` p95 (`gs query`), `833.0 ops/s` combined.
  - `1,000` tx: **`16.744 ms` p95** (`gs patch`), `1.009 ms` p95 (`gs query`), **`1,021.5 ops/s`** combined (`6.2x` faster than the flat DAG layout's `103.109 ms` p95).
- **Zero manual manifests**: dependency closure, invalidation sets, and link graphs are derived purely from symbol hashes, shard roots, and typed edges.

---

## 2. `.gs-store/` Content-Addressed Layout (64-Shard Merkle-DAG)

```text
.gs-store/
  objects/
    sym/<hh>/<sha256>          # Canonical symbol node (IR hash, kind, arity, effect mask, edges)
    edge/<hh>/<sha256>         # Typed directed edge (src_sym_hash, dst_sym_hash, edge_kind)
    shard/<hh>/<sha256>        # Immutable 64-way shard bucket (shard_id 0..63, merkle_hash, sym map)
    dag/<hh>/<sha256>          # Immutable fixed-size 64-slot Merkle root (parent_dag, seq, shards[64])
  txlog/
    shard-<00..3f>/<seq>-<tx_hash>.tx   # Append-only 64-sharded transaction journal (strict seq+1)
  refs/
    main                       # Atomic 64-hex pointer to active Merkle root (CAS via renameat2/os.replace)
  locks/
    cas.lock                   # Short-lived advisory flock for root pointer swap only
```

### 2.1 Canonical 64-Shard Routing & Lock Ordering
- Each symbol routes deterministically to shard `sym_shard_id(sym_id) = sym_id mod 64` (normalized into `[0, 63]`).
- A single-symbol `gs patch` writes its immutable `objects/sym/` object **lock-free**, then under `locks/cas.lock` updates only **one** immutable `objects/shard/<hh>/<sha256>` bucket and the fixed-size 64-slot `objects/dag/<hh>/<sha256>` root.
- Multi-shard transactions must acquire shard locks strictly in ascending canonical order (`symstore_shard_lock_first` -> `symstore_shard_lock_second`, validated by `symstore_check_lock_order(held, next)` with `held < next`) to eliminate deadlocks.

### 2.2 Canonical Symbol Node (`objects/sym/`)
Each symbol node is normalized before hashing (whitespace-stripped, alpha-renamed locals, sorted attribute flags, canonical effect mask, sorted outgoing edge hashes):
- `kind`: `1=FN`, `2=RECORD`, `3=ENUM`, `4=VIEW`, `5=LAW`, `6=WITNESS`, `7=EFFECT`, `8=MODULE`
- `arity`: `0..6` (ABI v1 ceiling)
- `eff_mask`: 7-bit capability mask (`0=PURE`, `1=READ`, `2=WRITE`, `4=NET`, `8=FS`, `16=EXEC`, `32=CLOCK`, `64=RAND`)
- `body_hash`: canonical normalized AST/SSA/IR digest
- `edge_hashes`: lexicographically sorted list of outgoing edge digests

### 2.3 Typed Dependency Edges (`objects/edge/`)
- `1=CALL`: caller invokes callee symbol
- `2=TYPE`: symbol signature or body references type/record/enum
- `3=REGION`: memory region ownership/lifetime edge
- `4=LAW`: proof law binds target symbol
- `5=WITNESS`: witness validates law node
- `6=EFFECT`: effect capability propagation edge

Self-loops (`src == dst`) are rejected at write time for structural DAG edges unless explicitly lowered as a recursive call node metadata flag.

### 2.4 Deterministic `txlog` Replay Monotonicity
Each journal record written under `txlog/shard-<00..3f>/` is validated by `symstore_validate_txlog_record` and chained during replay via `symstore_replay_step_ok`:
- `shard_id` must be in `0..63` (otherwise `311`).
- `tx_hash`, `base_root`, and `new_root` must be valid non-zero hashes mod `2^31 - 1` (otherwise `302`).
- `prev_seq >= 0` and `seq == prev_seq + 1` strictly (otherwise `313` replay violation).
- Replay state root must match `rec_base_root` (otherwise `304` stale CAS).
- Record digest is computed deterministically via `symstore_txlog_hash(shard_id, seq, tx_hash, new_root)`.

### 2.5 Zero Manual Manifests
The build, verification, and incremental recompile graphs are computed solely by traversing `refs/main -> dag -> shard[0..63] -> sym -> edge`:
- No `manifest.tsv`, `CMakeLists.txt`, or hand-edited index files are required.
- Any symbol whose transitive closure of `(sym_hash, edge_hash)` is unchanged retains its cached artifact hash verbatim.
- Dead-code elimination and deduplication fall out directly from content addressing (identical normalized bodies share one `sym/<hh>/<sha256>` object).

---

## 3. `gs query` & `gs patch` CLI Contract

### 3.1 `gs query`
```text
gs query <symbol_or_hash> [--store .gs-store] [--deps | --rdeps | --subtree | --proof]
```
- Resolves `<symbol_or_hash>` through `refs/main -> dag -> shard[sym_shard_id(id)]`.
- Outputs deterministic structured node metadata: `sym_hash`, `kind`, `arity`, `eff_mask`, outgoing edges (`--deps`), reverse dependents (`--rdeps`), full transitive closure (`--subtree`), or attached `LAW`/`WITNESS` receipts (`--proof`).
- Read-only; lock-free against immutable `objects/`.

### 3.2 `gs patch`
```text
gs patch <symbol> <expect_sha256> <repl.gs|repl_hash> [--store .gs-store] [--tx-id <id>] [--dry-run] [--out <out.elf>]
```
1. Canonicalizes the replacement symbol and computes `new_hash` and `sym_shard_id(symbol)`.
2. Checks `symstore_validate_node`, `symstore_validate_edge`, and `symstore_check_effect_narrow` (no silent capability widening).
3. Verifies `expect_sha256` against the current symbol hash in its shard (`CAS` check).
4. Checks DAG acyclicity across newly added edges and ascending shard lock order (`symstore_check_lock_order`) for multi-shard writes.
5. Writes immutable `sym` and `edge` objects **before** acquiring `locks/cas.lock`.
6. Under `locks/cas.lock`, writes the updated shard object + 64-slot root DAG object, atomically swaps `refs/main` via `renameat2`/`os.replace`, and appends the monotonic `txlog/shard-<00..3f>/` record.

### 3.3 Fail-Closed Status Codes (mirrors `std/symbol_store.gs`)
| Code | Name | Meaning |
|---:|---|---|
| `0` | `OK` | Valid / committed |
| `301` | `ERR_BAD_KIND` | Unknown symbol node or edge kind |
| `302` | `ERR_BAD_HASH` | Invalid/zero/negative content hash or id |
| `303` | `ERR_BAD_ARITY` | Arity outside `0..6` or negative edge count |
| `304` | `ERR_STALE_CAS` | Expected base hash does not match current root/symbol (rebase required) |
| `305` | `ERR_CONFLICT_DIVERGENT` | Same symbol patched from same base to two distinct hashes |
| `306` | `ERR_DANGLING_EDGE` | Edge endpoint missing or invalid self-edge |
| `307` | `ERR_CYCLE` | Merge introduces a dependency cycle |
| `308` | `ERR_EFFECT_WIDEN` | Replacement widens effect/capability mask without escalation |
| `309` | `ERR_BAD_TX` | Invalid transaction envelope or forbidden flag |
| `310` | `ERR_BAD_CLI` | Unknown CLI op, missing args, or store not initialized |
| `311` | `ERR_BAD_SHARD` | Shard ID outside `0..63` |
| `312` | `ERR_BAD_LOCK_ORDER` | Non-ascending or re-entrant shard lock acquisition (`held >= next`) |
| `313` | `ERR_TXLOG_REPLAY` | Non-monotonic `txlog` sequence (`prev_seq < 0` or `seq != prev_seq + 1`) |

---

## 4. Deterministic Merge & Conflict Rules

Given two concurrent transactions `tx_a = (sym_a, old_a, new_a)` and `tx_b = (sym_b, old_b, new_b)`:

1. **Disjoint symbols (`sym_a != sym_b`)**: Unconditionally commute. Auto-merge by applying both deltas and folding the sibling hashes with the order-independent sorted pair hash (`combine(min(a,b), max(a,b))`) inside each shard and across the 64 shard roots.
2. **Idempotent convergence (`sym_a == sym_b && new_a == new_b`)**: Auto-merge as a single node write (no conflict).
3. **Divergent same-base (`sym_a == sym_b && old_a == old_b && new_a != new_b`)**: Deterministic conflict (`305`). Neither transaction overwrites the other; wall-clock timestamps are never used as tie-breakers.
4. **Stale CAS (`sym_a == sym_b && old_a != old_b && new_a != new_b`)**: Reject stale transaction with `304`; caller must re-query and rebase against the new Merkle root.
5. **Global safety invariants**: Any merge with a cycle (`307`), dangling edge (`306`), effect widening (`308`), invalid shard (`311`), out-of-order shard lock (`312`), or non-monotonic `txlog` replay (`313`) fails closed before `refs/main` is updated.

---

## 5. Concurrency & Verified SLA (`de3`, 64-Shard Merkle-DAG)

| Metric | SLA Target | Verified `100` tx | Verified `1,000` tx |
|---|---:|---:|---:|
| `gs patch` p50 | — | `7.802 ms` | `8.169 ms` |
| `gs patch` p95 | `< 50 ms` | `20.602 ms` (PASS) | **`16.744 ms` (PASS)** |
| `gs patch` p99 | — | `24.345 ms` | `25.519 ms` |
| `gs query` p95 | `< 50 ms` | `0.307 ms` (PASS) | `1.009 ms` (PASS) |
| Combined throughput | — | `833.0 ops/s` | **`1,021.5 ops/s`** |
| Lost updates / silent overwrites | `0` | `0` | `0` |
| Commuting root determinism | `100%` | `100%` | `100%` |
| Manual manifest files | `0` | `0` | `0` |

Lock scope is restricted strictly to the single-shard + fixed-size 64-slot root swap and final pointer CAS (`refs/main`), while parsing, canonicalization, hashing, and `objects/sym/` writes execute fully in parallel outside the lock.

---

## 6. Verification

- Pure-GS contract implementation: `std/symbol_store.gs`
- Contract, 64-shard routing, lock ordering, `txlog` replay & concurrency verifier: `scripts/test-phase3-symbol-store.py`
- Live multi-process benchmark harness & report: `scripts/bench-phase3-symbol-store.py`, `docs/PHASE3_LIVE_BENCHMARK.md`
