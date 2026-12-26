# Phase 3 Specification: Symbol-Native Merkle-DAG Store (`.gs-store/`)

**Status:** Core Foundation (`GS-REV-PHASE3-SYMBOL-NATIVE-MERKLE-STORE-CORE`)  
**Moratorium Compliance:** Pure-GS contract & spec only (`0` `.elf` committed in Git; tested in `/tmp/` via `bootstrap/gs-seed.x86_64.elf`).

---

## 1. Objective

Replace file-level lockstep Git edits and hand-maintained manifests with a **content-addressed symbol-native Merkle-DAG store** (`.gs-store/`). Every function, type, law, witness, and dependency edge is addressed by its canonical content hash, enabling concurrent agent edits via `gs query` and `gs patch` with deterministic, conflict-free CAS commits.

Target concurrency envelope:
- **100 -> 1,000 parallel transactions** against a single `.gs-store/` root.
- **`< 50 ms` p95** per transaction commit (CAS validation + Merkle root recomputation + cycle/effect check).
- **Zero manual manifests**: dependency closure, invalidation sets, and link graphs are derived purely from symbol hashes and typed edges.

---

## 2. `.gs-store/` Content-Addressed Layout

```text
.gs-store/
  objects/
    sym/<hh>/<sha256>          # Canonical symbol node (IR hash, kind, arity, effect mask, edges)
    edge/<hh>/<sha256>         # Typed directed edge (src_sym_hash, dst_sym_hash, edge_kind)
    dag/<hh>/<sha256>          # Immutable Merkle root snapshot (parent_root, sorted tree hash, tx_id)
  txlog/
    shard-<00..ff>/<seq>-<tx_hash>.tx   # Append-only sharded transaction journal
  refs/
    main                       # Atomic 64-hex pointer to active Merkle root (CAS via renameat2)
  locks/
    cas.lock                   # Short-lived advisory flock for root pointer swap only
```

### 2.1 Canonical Symbol Node (`objects/sym/`)
Each symbol node is normalized before hashing (whitespace-stripped, alpha-renamed locals, sorted attribute flags, canonical effect mask, sorted outgoing edge hashes):
- `kind`: `1=FN`, `2=RECORD`, `3=ENUM`, `4=VIEW`, `5=LAW`, `6=WITNESS`, `7=EFFECT`, `8=MODULE`
- `arity`: `0..6` (ABI v1 ceiling)
- `eff_mask`: 7-bit capability mask (`0=PURE`, `1=READ`, `2=WRITE`, `4=NET`, `8=FS`, `16=EXEC`, `32=CLOCK`, `64=RAND`)
- `body_hash`: canonical normalized AST/SSA/IR digest
- `edge_hashes`: lexicographically sorted list of outgoing edge digests

### 2.2 Typed Dependency Edges (`objects/edge/`)
- `1=CALL`: caller invokes callee symbol
- `2=TYPE`: symbol signature or body references type/record/enum
- `3=REGION`: memory region ownership/lifetime edge
- `4=LAW`: proof law binds target symbol
- `5=WITNESS`: witness validates law node
- `6=EFFECT`: effect capability propagation edge

Self-loops (`src == dst`) are rejected at write time for structural DAG edges unless explicitly lowered as a recursive call node metadata flag.

### 2.3 Zero Manual Manifests
The build, verification, and incremental recompile graphs are computed solely by traversing `refs/main -> dag -> sym -> edge`:
- No `manifest.tsv`, `CMakeLists.txt`, or hand-edited index files are required.
- Any symbol whose transitive closure of `(sym_hash, edge_hash)` is unchanged retains its cached artifact hash verbatim.
- Dead-code elimination and deduplication fall out directly from content addressing (identical normalized bodies share one `sym/<hh>/<sha256>` object).

---

## 3. `gs query` & `gs patch` CLI Contract

### 3.1 `gs query`
```text
gs query <symbol_or_hash> [--store .gs-store] [--deps | --rdeps | --subtree | --proof]
```
- Resolves `<symbol_or_hash>` against the current `refs/main` Merkle root.
- Outputs deterministic structured node metadata: `sym_hash`, `kind`, `arity`, `eff_mask`, outgoing edges (`--deps`), reverse dependents (`--rdeps`), full transitive closure (`--subtree`), or attached `LAW`/`WITNESS` receipts (`--proof`).
- Read-only; lock-free against immutable `objects/`.

### 3.2 `gs patch`
```text
gs patch <symbol> <expect_sha256> <repl.gs|repl_hash> [--store .gs-store] [--tx-id <id>] [--dry-run] [--out <out.elf>]
```
1. Canonicalizes the replacement symbol and computes `new_hash`.
2. Checks `symstore_validate_node`, `symstore_validate_edge`, and `symstore_check_effect_narrow` (no silent capability widening).
3. Verifies `expect_sha256` against the current symbol hash in `refs/main` (`CAS` check).
4. Checks DAG acyclicity across newly added edges.
5. Writes immutable `sym`, `edge`, and `dag` objects **before** acquiring `locks/cas.lock`.
6. Atomically swaps `refs/main` via `renameat2` under `locks/cas.lock` and appends the journal entry to `txlog/shard-<hh>/`.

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

---

## 4. Deterministic Merge & Conflict Rules

Given two concurrent transactions `tx_a = (sym_a, old_a, new_a)` and `tx_b = (sym_b, old_b, new_b)`:

1. **Disjoint symbols (`sym_a != sym_b`)**: Unconditionally commute. Auto-merge by applying both deltas and folding the new sibling hashes with the order-independent sorted pair hash (`combine(min(a,b), max(a,b))`).
2. **Idempotent convergence (`sym_a == sym_b && new_a == new_b`)**: Auto-merge as a single node write (no conflict).
3. **Divergent same-base (`sym_a == sym_b && old_a == old_b && new_a != new_b`)**: Deterministic conflict (`305`). Neither transaction overwrites the other; wall-clock timestamps are never used as tie-breakers.
4. **Stale CAS (`sym_a == sym_b && old_a != old_b && new_a != new_b`)**: Reject stale transaction with `304`; caller must re-query and rebase against the new Merkle root.
5. **Global safety invariants**: Any merge with a cycle (`307`), dangling edge (`306`), or effect widening (`308`) fails closed before `refs/main` is updated.

---

## 5. Concurrency & Performance Target

| Metric | Phase 3 Initial Target | Scale Target |
|---|---:|---:|
| Parallel transactions | `100` | `1,000` |
| Commit latency (p95) | `< 50 ms` | `< 50 ms` |
| Lost updates / silent overwrites | `0` | `0` |
| Commuting root determinism | `100%` | `100%` |
| Manual manifest files | `0` | `0` |

Lock scope is restricted strictly to the final pointer CAS (`refs/main`), while parsing, canonicalization, hashing, and object writes execute fully in parallel outside the lock.

---

## 6. Verification & Next Step

- Pure-GS contract implementation: `std/symbol_store.gs`
- Contract + concurrency simulation verifier: `scripts/test-phase3-symbol-store.py`
- Next milestone: live multi-process benchmark harness driving `100 -> 1,000` concurrent `gs query`/`gs patch` operations against a real `.gs-store/` directory and recording p50/p95/p99 latency on `de3`.
