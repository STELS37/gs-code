#!/usr/bin/env python3
"""Live multi-process benchmark harness for Phase 3 symbol-native Merkle-DAG store.

Exercises 100 and 1,000 concurrent `gs query` / `gs patch` operations against a real
temporary `.gs-store/` directory on disk (`/tmp/gs_store_bench_*`, removed in finally:).

Uses a 64-shard content-addressed Merkle-DAG layout so each single-symbol patch only
rewrites one small immutable shard object plus the fixed-size root DAG object under
`locks/cas.lock`, keeping lock hold time sub-millisecond even at 1,000 symbols.

Validates:
- Merkle-DAG integrity (refs/main -> dag -> shard -> sym SHA-256 + recomputed root)
- Zero manual manifests inside `.gs-store/`
- Commutativity for disjoint symbol patches (identical final Merkle root in two orders)
- Idempotency (same symbol, same new hash converges without conflict)
- Fail-closed blocking of stale CAS (304) and divergent same-base (305) writes
- Real disk + fcntl.flock latency (p50 / p95 / p99) against the <50 ms p95 target
"""

import concurrent.futures
import fcntl
import hashlib
import json
import os
import random
import shutil
import tempfile
import time

HASH_MOD = 2147483647
HASH_MUL = 65599
SHARD_COUNT = 64

ERR_OK = 0
ERR_STALE_CAS = 304
ERR_CONFLICT_DIVERGENT = 305

P95_TARGET_MS = 50.0


def mix_step(acc, val):
    return (((acc % HASH_MOD) * HASH_MUL) + (val % HASH_MOD) + 17) % HASH_MOD


def hash_symbol(kind, name_hash, arity, eff_mask, body_hash):
    h = 216613626
    for v in (kind, name_hash, arity, eff_mask, body_hash):
        h = mix_step(h, v)
    return 1 if h == 0 else h


def combine_pair(a, b):
    a %= HASH_MOD
    b %= HASH_MOD
    lo, hi = (a, b) if a <= b else (b, a)
    h = mix_step(mix_step(911382323, lo), hi)
    return 1 if h == 0 else h


def fold_merkle_list(values):
    if not values:
        return 1
    nodes = list(values)
    while len(nodes) > 1:
        nxt = []
        for i in range(0, len(nodes), 2):
            if i + 1 < len(nodes):
                nxt.append(combine_pair(nodes[i], nodes[i + 1]))
            else:
                nxt.append(nodes[i])
        nodes = nxt
    return nodes[0]


def shard_merkle_hash(sym_map):
    if not sym_map:
        return 1
    nodes = [combine_pair(int(k), int(v)) for k, v in sorted(sym_map.items(), key=lambda kv: int(kv[0]))]
    return fold_merkle_list(nodes)


def root_from_shard_hashes(shard_hashes):
    return fold_merkle_list([int(shard_hashes[i]) for i in range(SHARD_COUNT)])


def shard_idx(sym_id):
    return int(sym_id) % SHARD_COUNT


def sha256_hex(data_bytes):
    return hashlib.sha256(data_bytes).hexdigest()


def _obj_path(store_root, kind, digest):
    return os.path.join(store_root, "objects", kind, digest[:2], digest)


def _write_obj_if_missing(store_root, kind, obj_dict):
    raw = json.dumps(obj_dict, sort_keys=True, separators=(",", ":")).encode("utf-8")
    digest = sha256_hex(raw)
    dst = _obj_path(store_root, kind, digest)
    if not os.path.exists(dst):
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        tmp = f"{dst}.tmp.{os.getpid()}.{time.monotonic_ns()}"
        with open(tmp, "wb") as f:
            f.write(raw)
        os.replace(tmp, dst)
    return digest


def _read_obj(store_root, kind, digest):
    path = _obj_path(store_root, kind, digest)
    with open(path, "rb") as f:
        raw = f.read()
    actual = sha256_hex(raw)
    if actual != digest:
        raise AssertionError(f"Object hash mismatch for {kind}/{digest}: got {actual}")
    return json.loads(raw.decode("utf-8"))


def _read_ref_main(store_root):
    ref_path = os.path.join(store_root, "refs", "main")
    with open(ref_path, "r", encoding="utf-8") as f:
        return f.read().strip()


def _write_ref_main_atomic(store_root, dag_digest):
    ref_path = os.path.join(store_root, "refs", "main")
    tmp = f"{ref_path}.tmp.{os.getpid()}.{time.monotonic_ns()}"
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(dag_digest + "\n")
    os.replace(tmp, ref_path)


def init_store(store_root, base_symbols):
    for sub in ("objects/sym", "objects/edge", "objects/shard", "objects/dag", "txlog", "refs", "locks"):
        os.makedirs(os.path.join(store_root, sub), exist_ok=True)
    lock_path = os.path.join(store_root, "locks", "cas.lock")
    with open(lock_path, "a+", encoding="utf-8"):
        pass

    buckets = [{} for _ in range(SHARD_COUNT)]
    bucket_objs = [{} for _ in range(SHARD_COUNT)]
    for sym_id, sym_h in sorted(base_symbols.items()):
        s_idx = shard_idx(sym_id)
        sym_digest = _write_obj_if_missing(
            store_root,
            "sym",
            {
                "sym_id": sym_id,
                "kind": 1,
                "arity": 2,
                "eff_mask": 1,
                "sym_hash": sym_h,
            },
        )
        key = str(sym_id)
        buckets[s_idx][key] = sym_h
        bucket_objs[s_idx][key] = sym_digest

    shard_digests = []
    shard_hashes = []
    for i in range(SHARD_COUNT):
        sh = shard_merkle_hash(buckets[i])
        sd = _write_obj_if_missing(
            store_root,
            "shard",
            {
                "shard": i,
                "merkle_hash": sh,
                "symbols": buckets[i],
                "sym_objs": bucket_objs[i],
                "last_base": {},
            },
        )
        shard_digests.append(sd)
        shard_hashes.append(sh)

    root_hash = root_from_shard_hashes(shard_hashes)
    dag_digest = _write_obj_if_missing(
        store_root,
        "dag",
        {
            "parent_dag": "",
            "seq": 0,
            "merkle_root": root_hash,
            "shards": shard_digests,
            "shard_hashes": shard_hashes,
            "tx_id": "genesis",
        },
    )
    _write_ref_main_atomic(store_root, dag_digest)
    return dag_digest, root_hash


def gs_query_op(store_root, sym_id):
    """Lock-free read of refs/main -> dag -> shard -> sym object."""
    t0 = time.perf_counter()
    dag_digest = _read_ref_main(store_root)
    dag = _read_obj(store_root, "dag", dag_digest)
    s_idx = shard_idx(sym_id)
    shard = _read_obj(store_root, "shard", dag["shards"][s_idx])
    sym_digest = shard["sym_objs"].get(str(sym_id))
    sym_obj = _read_obj(store_root, "sym", sym_digest) if sym_digest else None
    lat_ms = (time.perf_counter() - t0) * 1000.0
    return {
        "op": "query",
        "rc": ERR_OK if sym_obj is not None else ERR_STALE_CAS,
        "sym_id": sym_id,
        "sym_hash": sym_obj["sym_hash"] if sym_obj else 0,
        "lat_ms": lat_ms,
    }


def gs_patch_op(store_root, sym_id, expect_hash, new_hash, tx_id):
    """Write immutable sym object lock-free, then update 1 shard + root DAG under flock."""
    t0 = time.perf_counter()
    sym_digest = _write_obj_if_missing(
        store_root,
        "sym",
        {
            "sym_id": sym_id,
            "kind": 1,
            "arity": 2,
            "eff_mask": 1,
            "sym_hash": new_hash,
        },
    )

    lock_path = os.path.join(store_root, "locks", "cas.lock")
    key = str(sym_id)
    s_idx = shard_idx(sym_id)
    with open(lock_path, "r+", encoding="utf-8") as lf:
        fcntl.flock(lf.fileno(), fcntl.LOCK_EX)
        try:
            cur_dag_digest = _read_ref_main(store_root)
            dag = _read_obj(store_root, "dag", cur_dag_digest)
            shard = _read_obj(store_root, "shard", dag["shards"][s_idx])
            symbols = shard["symbols"]
            sym_objs = shard["sym_objs"]
            last_base = shard.get("last_base", {})
            cur_hash = int(symbols.get(key, 0))

            if cur_hash == new_hash:
                rc = ERR_OK
                status = "idempotent"
                new_root = dag["merkle_root"]
                new_dag_digest = cur_dag_digest
            elif cur_hash != expect_hash:
                prev_base = last_base.get(key)
                if prev_base is not None and int(prev_base) == expect_hash:
                    rc = ERR_CONFLICT_DIVERGENT
                    status = "divergent_305"
                else:
                    rc = ERR_STALE_CAS
                    status = "stale_304"
                new_root = dag["merkle_root"]
                new_dag_digest = cur_dag_digest
            else:
                seq = int(dag["seq"]) + 1
                symbols[key] = new_hash
                sym_objs[key] = sym_digest
                last_base[key] = expect_hash
                new_sh = shard_merkle_hash(symbols)
                new_sd = _write_obj_if_missing(
                    store_root,
                    "shard",
                    {
                        "shard": s_idx,
                        "merkle_hash": new_sh,
                        "symbols": symbols,
                        "sym_objs": sym_objs,
                        "last_base": last_base,
                    },
                )
                shards = list(dag["shards"])
                shard_hashes = list(dag["shard_hashes"])
                shards[s_idx] = new_sd
                shard_hashes[s_idx] = new_sh
                new_root = root_from_shard_hashes(shard_hashes)
                new_dag_digest = _write_obj_if_missing(
                    store_root,
                    "dag",
                    {
                        "parent_dag": cur_dag_digest,
                        "seq": seq,
                        "merkle_root": new_root,
                        "shards": shards,
                        "shard_hashes": shard_hashes,
                        "tx_id": tx_id,
                    },
                )
                tx_dir = os.path.join(store_root, "txlog", f"shard-{sha256_hex(tx_id.encode('utf-8'))[:2]}")
                os.makedirs(tx_dir, exist_ok=True)
                tx_path = os.path.join(tx_dir, f"{seq:06d}-{sha256_hex((tx_id + new_dag_digest).encode('utf-8'))[:16]}.tx")
                with open(tx_path, "w", encoding="utf-8") as tf:
                    tf.write(f"{seq}\t{tx_id}\t{sym_id}\t{expect_hash}\t{new_hash}\t{new_dag_digest}\n")
                _write_ref_main_atomic(store_root, new_dag_digest)
                rc = ERR_OK
                status = "committed"
        finally:
            fcntl.flock(lf.fileno(), fcntl.LOCK_UN)

    lat_ms = (time.perf_counter() - t0) * 1000.0
    return {
        "op": "patch",
        "rc": rc,
        "status": status,
        "sym_id": sym_id,
        "root": new_root,
        "dag": new_dag_digest,
        "lat_ms": lat_ms,
    }


def _worker_exec(task):
    if task[0] == "query":
        return gs_query_op(task[1], task[2])
    return gs_patch_op(task[1], task[2], task[3], task[4], task[5])


def percentile(values, p):
    if not values:
        return 0.0
    s = sorted(values)
    idx = max(0, min(len(s) - 1, int(round((p / 100.0) * (len(s) - 1)))))
    return round(s[idx], 3)


def latency_stats(values):
    if not values:
        return {"count": 0, "min_ms": 0.0, "p50_ms": 0.0, "p95_ms": 0.0, "p99_ms": 0.0, "max_ms": 0.0}
    return {
        "count": len(values),
        "min_ms": round(min(values), 3),
        "p50_ms": percentile(values, 50),
        "p95_ms": percentile(values, 95),
        "p99_ms": percentile(values, 99),
        "max_ms": round(max(values), 3),
    }


def verify_store_integrity(store_root):
    forbidden = []
    for root, _, files in os.walk(store_root):
        for fn in files:
            low = fn.lower()
            if low.startswith("manifest") or low in ("cmakelists.txt", "makefile", "index.json"):
                forbidden.append(os.path.join(root, fn))
    if forbidden:
        raise AssertionError(f"Manual manifest files found: {forbidden}")

    dag_digest = _read_ref_main(store_root)
    dag = _read_obj(store_root, "dag", dag_digest)
    recomputed_shard_hashes = []
    total_syms = 0
    for i in range(SHARD_COUNT):
        shard = _read_obj(store_root, "shard", dag["shards"][i])
        sh = shard_merkle_hash(shard["symbols"])
        if sh != int(dag["shard_hashes"][i]) or sh != int(shard["merkle_hash"]):
            raise AssertionError(f"Shard {i} Merkle hash mismatch")
        for k, sym_digest in shard["sym_objs"].items():
            sym_obj = _read_obj(store_root, "sym", sym_digest)
            if int(sym_obj["sym_hash"]) != int(shard["symbols"][k]):
                raise AssertionError(f"Symbol object hash drift for sym_id={k}")
        recomputed_shard_hashes.append(sh)
        total_syms += len(shard["symbols"])

    recomputed_root = root_from_shard_hashes(recomputed_shard_hashes)
    if recomputed_root != int(dag["merkle_root"]):
        raise AssertionError(f"Merkle root mismatch: stored={dag['merkle_root']} recomputed={recomputed_root}")
    return {"dag_seq": dag["seq"], "merkle_root": recomputed_root, "symbol_count": total_syms, "manual_manifests": 0}


def run_benchmark_tier(n_tx, workers):
    store_a = tempfile.mkdtemp(prefix=f"gs_store_bench_{n_tx}a_", dir="/tmp")
    store_b = tempfile.mkdtemp(prefix=f"gs_store_bench_{n_tx}b_", dir="/tmp")
    store_c = tempfile.mkdtemp(prefix=f"gs_store_bench_{n_tx}c_", dir="/tmp")
    try:
        base = {i: hash_symbol(1, i, 2, 1, 1000 + i) for i in range(1, n_tx + 1)}
        init_store(store_a, base)
        init_store(store_b, base)
        init_store(store_c, base)

        patch_tasks_a = []
        patch_tasks_b = []
        for i in range(1, n_tx + 1):
            new_h = hash_symbol(1, i, 2, 1, 5000 + i)
            patch_tasks_a.append(("patch", store_a, i, base[i], new_h, f"txA-{n_tx}-{i}"))
            patch_tasks_b.append(("patch", store_b, i, base[i], new_h, f"txB-{n_tx}-{i}"))

        rng_a = random.Random(101 + n_tx)
        rng_b = random.Random(202 + n_tx)
        rng_a.shuffle(patch_tasks_a)
        rng_b.shuffle(patch_tasks_b)

        query_count = max(10, n_tx // 5)
        query_tasks_a = [("query", store_a, (i % n_tx) + 1) for i in range(query_count)]
        mixed_a = list(patch_tasks_a) + query_tasks_a
        rng_a.shuffle(mixed_a)

        t_wall0 = time.perf_counter()
        with concurrent.futures.ProcessPoolExecutor(max_workers=workers) as ex:
            results_a = list(ex.map(_worker_exec, mixed_a))
        wall_ms = (time.perf_counter() - t_wall0) * 1000.0

        with concurrent.futures.ProcessPoolExecutor(max_workers=workers) as ex:
            results_b = list(ex.map(_worker_exec, patch_tasks_b))

        patch_lats = [r["lat_ms"] for r in results_a if r["op"] == "patch"]
        query_lats = [r["lat_ms"] for r in results_a if r["op"] == "query"]
        all_lats = [r["lat_ms"] for r in results_a]

        committed_a = sum(1 for r in results_a if r["op"] == "patch" and r["rc"] == ERR_OK)
        committed_b = sum(1 for r in results_b if r["op"] == "patch" and r["rc"] == ERR_OK)
        if committed_a != n_tx or committed_b != n_tx:
            raise AssertionError(f"Expected {n_tx} commits, got a={committed_a} b={committed_b}")

        integ_a = verify_store_integrity(store_a)
        integ_b = verify_store_integrity(store_b)
        if integ_a["merkle_root"] != integ_b["merkle_root"]:
            raise AssertionError(
                f"Non-commutative Merkle root for {n_tx} tx: {integ_a['merkle_root']} != {integ_b['merkle_root']}"
            )

        sym_idem_new = hash_symbol(1, 1, 2, 1, 8001)
        r0 = gs_patch_op(store_c, 1, base[1], sym_idem_new, f"idem-seed-{n_tx}")
        assert r0["rc"] == ERR_OK
        idem_tasks = [("patch", store_c, 1, base[1], sym_idem_new, f"idem-{n_tx}-{k}") for k in range(4)]

        div_tasks = []
        for sym_id in (2, 3, 4):
            win = gs_patch_op(store_c, sym_id, base[sym_id], hash_symbol(1, sym_id, 2, 1, 8100 + sym_id), f"div-win-{n_tx}-{sym_id}")
            assert win["rc"] == ERR_OK
            div_tasks.append(("patch", store_c, sym_id, base[sym_id], hash_symbol(1, sym_id, 2, 1, 9100 + sym_id), f"div-lose-{n_tx}-{sym_id}"))

        stale_tasks = [
            ("patch", store_c, sym_id, base[sym_id] + 7, hash_symbol(1, sym_id, 2, 1, 7100 + sym_id), f"stale-{n_tx}-{sym_id}")
            for sym_id in (5, 6, 7)
        ]

        with concurrent.futures.ProcessPoolExecutor(max_workers=min(8, workers)) as ex:
            idem_res = list(ex.map(_worker_exec, idem_tasks))
            div_res = list(ex.map(_worker_exec, div_tasks))
            stale_res = list(ex.map(_worker_exec, stale_tasks))

        idem_ok = sum(1 for r in idem_res if r["rc"] == ERR_OK and r["status"] == "idempotent")
        div_305 = sum(1 for r in div_res if r["rc"] == ERR_CONFLICT_DIVERGENT)
        stale_304 = sum(1 for r in stale_res if r["rc"] == ERR_STALE_CAS)
        assert idem_ok == 4, f"Expected 4 idempotent, got {idem_ok}"
        assert div_305 == 3, f"Expected 3 divergent 305, got {div_305}"
        assert stale_304 == 3, f"Expected 3 stale 304, got {stale_304}"
        integ_c = verify_store_integrity(store_c)

        all_stats = latency_stats(all_lats)
        patch_stats = latency_stats(patch_lats)
        query_stats = latency_stats(query_lats)
        p95_pass = patch_stats["p95_ms"] < P95_TARGET_MS and all_stats["p95_ms"] < P95_TARGET_MS

        return {
            "n_tx": n_tx,
            "query_ops": query_count,
            "workers": workers,
            "shards": SHARD_COUNT,
            "wall_ms": round(wall_ms, 2),
            "throughput_ops_s": round(len(mixed_a) / (wall_ms / 1000.0), 1) if wall_ms > 0 else 0.0,
            "patch_latency": patch_stats,
            "query_latency": query_stats,
            "all_latency": all_stats,
            "p95_target_ms": P95_TARGET_MS,
            "p95_pass": p95_pass,
            "commutative_root": integ_a["merkle_root"],
            "commutative": True,
            "manual_manifests": integ_a["manual_manifests"] + integ_b["manual_manifests"] + integ_c["manual_manifests"],
            "idempotent_converged": idem_ok,
            "divergent_305_blocked": div_305,
            "stale_304_blocked": stale_304,
            "temp_dirs": [store_a, store_b, store_c],
        }
    finally:
        for d in (store_a, store_b, store_c):
            shutil.rmtree(d, ignore_errors=True)


def main():
    workers = min(8, os.cpu_count() or 4)
    tiers = {}
    all_cleaned = True
    for n_tx in (100, 1000):
        res = run_benchmark_tier(n_tx, workers)
        for d in res.pop("temp_dirs"):
            if os.path.exists(d):
                all_cleaned = False
        tiers[f"tx_{n_tx}"] = res

    overall_pass = all(t["p95_pass"] for t in tiers.values()) and all_cleaned
    out = {
        "status": "PASS" if overall_pass else "FAIL",
        "p95_target_ms": P95_TARGET_MS,
        "shards": SHARD_COUNT,
        "workers": workers,
        "cpu_count": os.cpu_count() or 0,
        "temp_cleanup_ok": all_cleaned,
        "tiers": tiers,
    }
    print(json.dumps(out, indent=2))
    if not overall_pass:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
