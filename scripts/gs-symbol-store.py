#!/usr/bin/env python3
"""Minimal CLI wrapper over the Phase 3 64-shard `.gs-store/` Merkle-DAG layout.

Subcommands:
  query   --store DIR [--sym-id INT | --shard-id INT | --root]
  patch   --store DIR --sym-id INT --kind INT --name-hash INT --arity INT
          --eff-mask INT --body-hash INT [--base-sym-hash INT]
          [--expected-root INT] [--expected-shard-root INT]
          [--prev-eff-mask INT] [--tx-hash INT]
          [--shard-locks CSV]
  replay  --store DIR [--rebuild-refs]
  --self-test

Fail-closed error codes (matching std/symbol_store.gs):
  0   ERR_OK
  301 ERR_BAD_KIND
  302 ERR_BAD_HASH
  303 ERR_BAD_ARITY
  304 ERR_STALE_CAS
  305 ERR_CONFLICT_DIVERGENT
  306 ERR_DANGLING_EDGE
  307 ERR_CYCLE
  308 ERR_EFFECT_WIDEN
  309 ERR_BAD_TX
  310 ERR_BAD_CLI
  311 ERR_BAD_SHARD
  312 ERR_BAD_LOCK_ORDER
  313 ERR_TXLOG_REPLAY
"""

import argparse
import contextlib
import fcntl
import hashlib
import json
import os
import shutil
import sys
import tempfile

SHARD_COUNT = 64
HASH_MOD = 2147483647
HASH_MUL = 65599
GENESIS_ROOT = 1
MAX_ARITY = 6
EFF_ALL_MASK = 127

ERR_OK = 0
ERR_BAD_KIND = 301
ERR_BAD_HASH = 302
ERR_BAD_ARITY = 303
ERR_STALE_CAS = 304
ERR_CONFLICT_DIVERGENT = 305
ERR_DANGLING_EDGE = 306
ERR_CYCLE = 307
ERR_EFFECT_WIDEN = 308
ERR_BAD_TX = 309
ERR_BAD_CLI = 310
ERR_BAD_SHARD = 311
ERR_BAD_LOCK_ORDER = 312
ERR_TXLOG_REPLAY = 313

ERROR_NAMES = {
    ERR_OK: "ERR_OK",
    ERR_BAD_KIND: "ERR_BAD_KIND",
    ERR_BAD_HASH: "ERR_BAD_HASH",
    ERR_BAD_ARITY: "ERR_BAD_ARITY",
    ERR_STALE_CAS: "ERR_STALE_CAS",
    ERR_CONFLICT_DIVERGENT: "ERR_CONFLICT_DIVERGENT",
    ERR_DANGLING_EDGE: "ERR_DANGLING_EDGE",
    ERR_CYCLE: "ERR_CYCLE",
    ERR_EFFECT_WIDEN: "ERR_EFFECT_WIDEN",
    ERR_BAD_TX: "ERR_BAD_TX",
    ERR_BAD_CLI: "ERR_BAD_CLI",
    ERR_BAD_SHARD: "ERR_BAD_SHARD",
    ERR_BAD_LOCK_ORDER: "ERR_BAD_LOCK_ORDER",
    ERR_TXLOG_REPLAY: "ERR_TXLOG_REPLAY",
}

VALID_NODE_KINDS = set(range(1, 9))
VALID_EDGE_KINDS = set(range(1, 7))


class StoreError(Exception):
    def __init__(self, code, detail=""):
        super().__init__(detail or ERROR_NAMES.get(code, str(code)))
        self.code = code
        self.detail = detail or ERROR_NAMES.get(code, str(code))


def norm_hash(x):
    r = x % HASH_MOD
    return r + HASH_MOD if r < 0 else r


def mix_step(acc, val):
    return norm_hash((norm_hash(acc) * HASH_MUL) + norm_hash(val) + 17)


def hash_symbol(kind, name_hash, arity, eff_mask, body_hash):
    h = 216613626
    for v in (kind, name_hash, arity, eff_mask, body_hash):
        h = mix_step(h, v)
    return 1 if h == 0 else h


def combine_pair(left_h, right_h):
    a = norm_hash(left_h)
    b = norm_hash(right_h)
    lo, hi = (a, b) if a <= b else (b, a)
    h = mix_step(mix_step(911382323, lo), hi)
    return 1 if h == 0 else h


def sym_shard_id(sym_id):
    return ((sym_id % SHARD_COUNT) + SHARD_COUNT) % SHARD_COUNT


def txlog_hash(shard_id, seq, tx_hash, new_root):
    h = 334214459
    for v in (shard_id, seq, tx_hash, new_root):
        h = mix_step(h, v)
    return 1 if h == 0 else h


def compute_shard_root(sym_hashes):
    if not sym_hashes:
        return GENESIS_ROOT
    items = sorted(sym_hashes)
    acc = items[0]
    for h in items[1:]:
        acc = combine_pair(acc, h)
    return acc


def compute_global_root(shard_roots):
    level = [shard_roots[i] for i in range(SHARD_COUNT)]
    while len(level) > 1:
        nxt = []
        for i in range(0, len(level), 2):
            nxt.append(combine_pair(level[i], level[i + 1]))
        level = nxt
    return level[0]


def canonical_bytes(obj):
    return json.dumps(obj, sort_keys=True, separators=(",", ":")).encode("utf-8")


def valid_hash_int(val):
    return isinstance(val, int) and not isinstance(val, bool) and 0 < val < HASH_MOD


def validate_shard_id(shard_id):
    if not isinstance(shard_id, int) or isinstance(shard_id, bool) or shard_id < 0 or shard_id >= SHARD_COUNT:
        raise StoreError(ERR_BAD_SHARD, f"shard_id={shard_id} outside 0..{SHARD_COUNT - 1}")


def validate_lock_order(shard_ids):
    prev = -1
    for sid in shard_ids:
        validate_shard_id(sid)
        if sid <= prev:
            raise StoreError(ERR_BAD_LOCK_ORDER, f"non-ascending lock order: {prev} -> {sid}")
        prev = sid


def ensure_store_dirs(store_root):
    for sub in ("objects/sym", "objects/shard", "objects/dag", "refs", "locks", "txlog"):
        os.makedirs(os.path.join(store_root, sub), exist_ok=True)


def write_cas_object(store_root, kind, obj):
    raw = canonical_bytes(obj)
    digest = hashlib.sha256(raw).hexdigest()
    obj_dir = os.path.join(store_root, "objects", kind, digest[:2])
    os.makedirs(obj_dir, exist_ok=True)
    obj_path = os.path.join(obj_dir, digest)
    if not os.path.exists(obj_path):
        tmp_path = f"{obj_path}.tmp.{os.getpid()}"
        with open(tmp_path, "wb") as f:
            f.write(raw)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp_path, obj_path)
    return digest


def read_cas_object(store_root, kind, digest):
    if not isinstance(digest, str) or len(digest) != 64:
        raise StoreError(ERR_BAD_HASH, f"invalid {kind} digest")
    obj_path = os.path.join(store_root, "objects", kind, digest[:2], digest)
    if not os.path.isfile(obj_path):
        raise StoreError(ERR_DANGLING_EDGE, f"missing {kind} object {digest[:12]}")
    with open(obj_path, "rb") as f:
        raw = f.read()
    if hashlib.sha256(raw).hexdigest() != digest:
        raise StoreError(ERR_BAD_HASH, f"corrupted {kind} object {digest[:12]}")
    try:
        return json.loads(raw.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise StoreError(ERR_BAD_HASH, f"invalid json in {kind} object {digest[:12]}: {exc}")


def write_refs_main(store_root, dag_digest, global_root):
    refs_dir = os.path.join(store_root, "refs")
    os.makedirs(refs_dir, exist_ok=True)
    refs_path = os.path.join(refs_dir, "main")
    tmp_path = f"{refs_path}.tmp.{os.getpid()}"
    payload = {"dag_obj": dag_digest, "root": global_root, "shards": SHARD_COUNT}
    with open(tmp_path, "wb") as f:
        f.write(canonical_bytes(payload) + b"\n")
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp_path, refs_path)
    return payload


def read_refs_main(store_root):
    refs_path = os.path.join(store_root, "refs", "main")
    if not os.path.isfile(refs_path):
        return None
    with open(refs_path, "rb") as f:
        raw = f.read()
    try:
        ref = json.loads(raw.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise StoreError(ERR_BAD_HASH, f"corrupted refs/main: {exc}")
    if "dag_obj" not in ref or "root" not in ref:
        raise StoreError(ERR_BAD_TX, "refs/main missing dag_obj/root")
    return ref


def write_txlog_record(store_root, rec):
    shard_id = rec["shard_id"]
    validate_shard_id(shard_id)
    shard_dir = os.path.join(store_root, "txlog", f"shard-{shard_id:02x}")
    os.makedirs(shard_dir, exist_ok=True)
    fname = f"{rec['seq']:08d}-{rec['tx_hash']:08x}.tx"
    fpath = os.path.join(shard_dir, fname)
    tmp_path = f"{fpath}.tmp.{os.getpid()}"
    with open(tmp_path, "wb") as f:
        f.write(canonical_bytes(rec) + b"\n")
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp_path, fpath)
    return fpath


@contextlib.contextmanager
def acquire_store_lock(store_root, shard_ids):
    validate_lock_order(shard_ids)
    locks_dir = os.path.join(store_root, "locks")
    os.makedirs(locks_dir, exist_ok=True)
    fds = []
    try:
        for sid in shard_ids:
            fd = os.open(os.path.join(locks_dir, f"shard-{sid:02x}.lock"), os.O_CREAT | os.O_RDWR, 0o600)
            fcntl.flock(fd, fcntl.LOCK_EX)
            fds.append(fd)
        cas_fd = os.open(os.path.join(locks_dir, "cas.lock"), os.O_CREAT | os.O_RDWR, 0o600)
        fcntl.flock(cas_fd, fcntl.LOCK_EX)
        fds.append(cas_fd)
        yield
    finally:
        for fd in reversed(fds):
            try:
                fcntl.flock(fd, fcntl.LOCK_UN)
            finally:
                os.close(fd)


def load_or_init_dag(store_root):
    ref = read_refs_main(store_root)
    if ref is None:
        return {
            "shards": [None] * SHARD_COUNT,
            "shard_roots": [GENESIS_ROOT] * SHARD_COUNT,
            "shard_seqs": [0] * SHARD_COUNT,
            "root": GENESIS_ROOT,
        }
    dag = read_cas_object(store_root, "dag", ref["dag_obj"])
    if (
        not isinstance(dag.get("shards"), list)
        or len(dag["shards"]) != SHARD_COUNT
        or not isinstance(dag.get("shard_roots"), list)
        or len(dag["shard_roots"]) != SHARD_COUNT
    ):
        raise StoreError(ERR_BAD_SHARD, "DAG object does not have 64 shard slots")
    if dag.get("root") != ref["root"]:
        raise StoreError(ERR_BAD_HASH, "refs/main root mismatch against DAG object")
    return dag


def cmd_query(store_root, sym_id=None, want_root=False, shard_id=None):
    if not os.path.isdir(store_root):
        raise StoreError(ERR_BAD_CLI, f"store not found: {store_root}")
    ref = read_refs_main(store_root)
    if shard_id is not None:
        validate_shard_id(shard_id)
    if ref is None:
        if shard_id is not None:
            return {
                "status": "ok",
                "root": GENESIS_ROOT,
                "shard_id": shard_id,
                "shard_root": GENESIS_ROOT,
                "shard_seq": 0,
                "shards": SHARD_COUNT,
                "dag_obj": None,
            }
        if want_root or sym_id is None:
            return {"status": "ok", "root": GENESIS_ROOT, "shards": SHARD_COUNT, "dag_obj": None}
        raise StoreError(ERR_DANGLING_EDGE, f"symbol {sym_id} not found (empty store)")
    dag = load_or_init_dag(store_root)
    recomputed = compute_global_root(dag["shard_roots"])
    if recomputed != dag["root"]:
        raise StoreError(ERR_BAD_HASH, f"global root mismatch: {recomputed} != {dag['root']}")
    if shard_id is not None:
        return {
            "status": "ok",
            "root": dag["root"],
            "shard_id": shard_id,
            "shard_root": dag["shard_roots"][shard_id],
            "shard_seq": dag.get("shard_seqs", [0] * SHARD_COUNT)[shard_id],
            "shards": SHARD_COUNT,
            "dag_obj": ref["dag_obj"],
        }
    if want_root or sym_id is None:
        return {
            "status": "ok",
            "root": dag["root"],
            "dag_obj": ref["dag_obj"],
            "shards": SHARD_COUNT,
            "non_empty_shards": sum(1 for s in dag["shards"] if s is not None),
        }
    if not isinstance(sym_id, int) or sym_id < 0:
        raise StoreError(ERR_BAD_HASH, f"invalid sym_id={sym_id}")
    sid = sym_shard_id(sym_id)
    shard_digest = dag["shards"][sid]
    if shard_digest is None:
        raise StoreError(ERR_DANGLING_EDGE, f"symbol {sym_id} not found in shard {sid}")
    shard = read_cas_object(store_root, "shard", shard_digest)
    sym_digest = shard.get("syms", {}).get(str(sym_id))
    if sym_digest is None:
        raise StoreError(ERR_DANGLING_EDGE, f"symbol {sym_id} not found in shard {sid}")
    sym = read_cas_object(store_root, "sym", sym_digest)
    return {
        "status": "ok",
        "root": dag["root"],
        "shard_id": sid,
        "shard_root": dag["shard_roots"][sid],
        "sym_id": sym_id,
        "sym_obj": sym_digest,
        "symbol": sym,
    }


def _check_no_cycle(sym_id, edge_dsts):
    if sym_id in edge_dsts:
        raise StoreError(ERR_CYCLE, f"self-edge cycle on symbol {sym_id}")


def cmd_patch(
    store_root,
    sym_id,
    kind,
    name_hash,
    arity,
    eff_mask,
    body_hash,
    base_sym_hash=None,
    expected_root=None,
    expected_shard_root=None,
    prev_eff_mask=None,
    tx_hash=None,
    shard_locks=None,
    edge_dsts=None,
):
    if kind not in VALID_NODE_KINDS:
        raise StoreError(ERR_BAD_KIND, f"invalid symbol kind={kind}")
    if not isinstance(arity, int) or arity < 0 or arity > MAX_ARITY:
        raise StoreError(ERR_BAD_ARITY, f"arity={arity} outside 0..{MAX_ARITY}")
    if not isinstance(eff_mask, int) or eff_mask < 0 or eff_mask > EFF_ALL_MASK:
        raise StoreError(ERR_BAD_TX, f"eff_mask={eff_mask} outside 0..{EFF_ALL_MASK}")
    if prev_eff_mask is not None and (eff_mask & ~prev_eff_mask) != 0:
        raise StoreError(ERR_EFFECT_WIDEN, f"effect widened: {prev_eff_mask} -> {eff_mask}")
    for label, val in (("name_hash", name_hash), ("body_hash", body_hash)):
        if not valid_hash_int(val):
            raise StoreError(ERR_BAD_HASH, f"invalid {label}={val}")
    if not isinstance(sym_id, int) or sym_id < 0:
        raise StoreError(ERR_BAD_HASH, f"invalid sym_id={sym_id}")
    if base_sym_hash is not None and base_sym_hash != 0 and not valid_hash_int(base_sym_hash):
        raise StoreError(ERR_BAD_HASH, f"invalid base_sym_hash={base_sym_hash}")
    if expected_root is not None and not valid_hash_int(expected_root):
        raise StoreError(ERR_BAD_HASH, f"invalid expected_root={expected_root}")
    if expected_shard_root is not None and not valid_hash_int(expected_shard_root):
        raise StoreError(ERR_BAD_HASH, f"invalid expected_shard_root={expected_shard_root}")
    if edge_dsts:
        _check_no_cycle(sym_id, edge_dsts)

    sid = sym_shard_id(sym_id)
    if shard_locks is not None:
        validate_lock_order(shard_locks)
        lock_list = shard_locks
    else:
        lock_list = [sid]

    ensure_store_dirs(store_root)
    new_sym_h = hash_symbol(kind, name_hash, arity, eff_mask, body_hash)
    if tx_hash is None:
        tx_hash = mix_step(mix_step(19937, sym_id + 1), new_sym_h)
        tx_hash = 1 if tx_hash == 0 else tx_hash
    if not valid_hash_int(tx_hash):
        raise StoreError(ERR_BAD_HASH, f"invalid tx_hash={tx_hash}")

    sym_obj = {
        "sym_id": sym_id,
        "kind": kind,
        "name_hash": name_hash,
        "arity": arity,
        "eff_mask": eff_mask,
        "body_hash": body_hash,
        "sym_hash": new_sym_h,
    }
    sym_digest = write_cas_object(store_root, "sym", sym_obj)

    with acquire_store_lock(store_root, lock_list):
        dag = load_or_init_dag(store_root)
        cur_root = dag["root"]
        if expected_root is not None and expected_root != cur_root:
            raise StoreError(ERR_STALE_CAS, f"expected_root={expected_root} != current={cur_root}")

        cur_shard_root = dag["shard_roots"][sid]
        if expected_shard_root is not None and expected_shard_root != cur_shard_root:
            raise StoreError(
                ERR_STALE_CAS,
                f"expected_shard_root={expected_shard_root} != current={cur_shard_root} (shard={sid})",
            )

        shard_digest = dag["shards"][sid]
        if shard_digest is not None:
            shard = read_cas_object(store_root, "shard", shard_digest)
            syms = dict(shard.get("syms", {}))
            hashes = {int(k): v for k, v in shard.get("hashes", {}).items()}
        else:
            syms = {}
            hashes = {}

        cur_sym_h = hashes.get(sym_id, 0)
        if base_sym_hash is not None:
            if cur_sym_h != base_sym_hash:
                if cur_sym_h == new_sym_h:
                    return {
                        "status": "ok",
                        "idempotent": True,
                        "sym_id": sym_id,
                        "shard_id": sid,
                        "shard_root": cur_shard_root,
                        "sym_hash": new_sym_h,
                        "root": cur_root,
                    }
                if base_sym_hash != 0 and cur_sym_h != 0:
                    raise StoreError(
                        ERR_CONFLICT_DIVERGENT,
                        f"divergent patch on sym_id={sym_id}: base={base_sym_hash} cur={cur_sym_h} new={new_sym_h}",
                    )
                raise StoreError(ERR_STALE_CAS, f"base_sym_hash={base_sym_hash} != current={cur_sym_h}")
        elif cur_sym_h == new_sym_h:
            return {
                "status": "ok",
                "idempotent": True,
                "sym_id": sym_id,
                "shard_id": sid,
                "shard_root": cur_shard_root,
                "sym_hash": new_sym_h,
                "root": cur_root,
            }

        prev_shard_root = dag["shard_roots"][sid]
        prev_seq = dag.get("shard_seqs", [0] * SHARD_COUNT)[sid]
        syms[str(sym_id)] = sym_digest
        hashes[sym_id] = new_sym_h
        new_shard_root = compute_shard_root(hashes.values())

        new_shard_obj = {
            "shard_id": sid,
            "syms": syms,
            "hashes": {str(k): v for k, v in sorted(hashes.items())},
            "shard_root": new_shard_root,
        }
        new_shard_digest = write_cas_object(store_root, "shard", new_shard_obj)

        new_shards = list(dag["shards"])
        new_shard_roots = list(dag["shard_roots"])
        new_shard_seqs = list(dag.get("shard_seqs", [0] * SHARD_COUNT))
        new_shards[sid] = new_shard_digest
        new_shard_roots[sid] = new_shard_root
        new_seq = prev_seq + 1
        new_shard_seqs[sid] = new_seq
        new_global_root = compute_global_root(new_shard_roots)

        new_dag = {
            "shards": new_shards,
            "shard_roots": new_shard_roots,
            "shard_seqs": new_shard_seqs,
            "root": new_global_root,
        }
        new_dag_digest = write_cas_object(store_root, "dag", new_dag)

        rec = {
            "shard_id": sid,
            "seq": new_seq,
            "prev_seq": prev_seq,
            "tx_hash": tx_hash,
            "base_root": prev_shard_root,
            "new_root": new_shard_root,
            "record_hash": txlog_hash(sid, new_seq, tx_hash, new_shard_root),
            "shard_obj": new_shard_digest,
        }
        write_txlog_record(store_root, rec)
        write_refs_main(store_root, new_dag_digest, new_global_root)

    return {
        "status": "ok",
        "idempotent": False,
        "sym_id": sym_id,
        "shard_id": sid,
        "shard_root": new_shard_root,
        "seq": new_seq,
        "sym_hash": new_sym_h,
        "sym_obj": sym_digest,
        "shard_obj": new_shard_digest,
        "dag_obj": new_dag_digest,
        "root": new_global_root,
    }


def cmd_replay(store_root, rebuild_refs=False):
    if not os.path.isdir(store_root):
        raise StoreError(ERR_BAD_CLI, f"store not found: {store_root}")
    reconstructed_shards = [None] * SHARD_COUNT
    reconstructed_roots = [GENESIS_ROOT] * SHARD_COUNT
    reconstructed_seqs = [0] * SHARD_COUNT
    replayed_records = 0

    for shard_id in range(SHARD_COUNT):
        shard_dir = os.path.join(store_root, "txlog", f"shard-{shard_id:02x}")
        if not os.path.isdir(shard_dir):
            continue
        tx_files = sorted(f for f in os.listdir(shard_dir) if f.endswith(".tx"))
        prev_seq = 0
        prev_root = GENESIS_ROOT

        for fname in tx_files:
            fpath = os.path.join(shard_dir, fname)
            with open(fpath, "rb") as f:
                raw = f.read()
            if not raw or not raw.endswith(b"\n"):
                raise StoreError(ERR_TXLOG_REPLAY, f"truncated:{fname}")
            try:
                rec = json.loads(raw.decode("utf-8"))
            except (UnicodeDecodeError, json.JSONDecodeError):
                raise StoreError(ERR_TXLOG_REPLAY, f"corrupt_json:{fname}")

            required = (
                "shard_id",
                "seq",
                "prev_seq",
                "tx_hash",
                "base_root",
                "new_root",
                "record_hash",
                "shard_obj",
            )
            if not all(k in rec for k in required):
                raise StoreError(ERR_TXLOG_REPLAY, f"missing_fields:{fname}")

            rec_shard = rec["shard_id"]
            if not isinstance(rec_shard, int) or rec_shard < 0 or rec_shard >= SHARD_COUNT:
                raise StoreError(ERR_BAD_SHARD, f"bad_shard:{fname}")
            if rec_shard != shard_id:
                raise StoreError(ERR_BAD_SHARD, f"shard_mismatch:{fname}")

            seq = rec["seq"]
            rec_prev_seq = rec["prev_seq"]
            tx_h = rec["tx_hash"]
            base_r = rec["base_root"]
            new_r = rec["new_root"]
            rec_h = rec["record_hash"]

            if any(not valid_hash_int(v) for v in (tx_h, base_r, new_r, rec_h)):
                raise StoreError(ERR_BAD_HASH, f"bad_hash:{fname}")
            if rec_prev_seq != prev_seq or seq != prev_seq + 1:
                raise StoreError(ERR_TXLOG_REPLAY, f"non_monotonic:{fname}")
            expected_h = txlog_hash(rec_shard, seq, tx_h, new_r)
            if rec_h != expected_h:
                raise StoreError(ERR_TXLOG_REPLAY, f"record_hash_mismatch:{fname}")
            if base_r != prev_root:
                raise StoreError(ERR_STALE_CAS, f"stale_base_root:{fname}")

            shard_obj = read_cas_object(store_root, "shard", rec["shard_obj"])
            if shard_obj.get("shard_root") != new_r:
                raise StoreError(ERR_BAD_HASH, f"shard_root_mismatch:{fname}")

            prev_seq = seq
            prev_root = new_r
            reconstructed_shards[shard_id] = rec["shard_obj"]
            reconstructed_roots[shard_id] = new_r
            reconstructed_seqs[shard_id] = seq
            replayed_records += 1

    global_root = compute_global_root(reconstructed_roots)
    dag_digest = None
    if rebuild_refs:
        with acquire_store_lock(store_root, []):
            dag_obj = {
                "shards": reconstructed_shards,
                "shard_roots": reconstructed_roots,
                "shard_seqs": reconstructed_seqs,
                "root": global_root,
            }
            dag_digest = write_cas_object(store_root, "dag", dag_obj)
            write_refs_main(store_root, dag_digest, global_root)

    return {
        "status": "ok",
        "replayed_records": replayed_records,
        "root": global_root,
        "rebuilt_refs": rebuild_refs,
        "dag_obj": dag_digest,
    }


def run_self_test():
    tmp = tempfile.mkdtemp(prefix="gs_symstore_cli_selftest_")
    passed = 0
    try:
        # 1. Patch 3 symbols across different shards
        r1 = cmd_patch(tmp, sym_id=1, kind=1, name_hash=101, arity=2, eff_mask=3, body_hash=1001)
        assert r1["status"] == "ok" and r1["seq"] == 1
        passed += 1

        r2 = cmd_patch(tmp, sym_id=65, kind=1, name_hash=102, arity=1, eff_mask=1, body_hash=1002)
        assert r2["status"] == "ok" and r2["shard_id"] == 1 and r2["seq"] == 2
        passed += 1

        r3 = cmd_patch(tmp, sym_id=42, kind=2, name_hash=103, arity=0, eff_mask=0, body_hash=1003)
        assert r3["status"] == "ok" and r3["shard_id"] == 42 and r3["seq"] == 1
        passed += 1

        # 2. Query symbol & root
        q1 = cmd_query(tmp, sym_id=42)
        assert q1["symbol"]["name_hash"] == 103
        qr = cmd_query(tmp, want_root=True)
        assert qr["root"] == r3["root"]
        passed += 1

        # 2b. Shard-local expected_shard_root CAS: disjoint shard edits survive global root change
        qs42_before = cmd_query(tmp, shard_id=42)
        assert qs42_before["shard_root"] == r3["shard_root"]
        # Advance shard 10 (changes global root, NOT shard 42 root)
        r_other = cmd_patch(tmp, sym_id=10, kind=1, name_hash=110, arity=0, eff_mask=0, body_hash=1010)
        assert r_other["root"] != r3["root"]
        r_local_ok = cmd_patch(
            tmp,
            sym_id=42,
            kind=2,
            name_hash=103,
            arity=0,
            eff_mask=0,
            body_hash=1042,
            base_sym_hash=r3["sym_hash"],
            expected_shard_root=qs42_before["shard_root"],
        )
        assert r_local_ok["status"] == "ok" and r_local_ok["shard_id"] == 42
        assert r_local_ok["shard_root"] != qs42_before["shard_root"]
        # Stale expected_shard_root fails closed with ERR_STALE_CAS (304)
        try:
            cmd_patch(
                tmp,
                sym_id=42,
                kind=2,
                name_hash=103,
                arity=0,
                eff_mask=0,
                body_hash=1043,
                expected_shard_root=qs42_before["shard_root"],
            )
        except StoreError as exc:
            assert exc.code == ERR_STALE_CAS
        else:
            raise AssertionError("expected ERR_STALE_CAS for stale expected_shard_root")
        # Restore sym 42 back to original body_hash=1003 so idempotent check below matches
        r3 = cmd_patch(tmp, sym_id=42, kind=2, name_hash=103, arity=0, eff_mask=0, body_hash=1003)
        passed += 1

        # 3. Idempotent duplicate patch
        dup = cmd_patch(tmp, sym_id=42, kind=2, name_hash=103, arity=0, eff_mask=0, body_hash=1003)
        assert dup["idempotent"] is True and dup["root"] == r3["root"]
        passed += 1

        # 4. Fail-closed error codes 301..313
        expect_cases = [
            (ERR_BAD_KIND, lambda: cmd_patch(tmp, 10, 99, 1, 0, 0, 1)),
            (ERR_BAD_HASH, lambda: cmd_patch(tmp, 10, 1, 0, 0, 0, 1)),
            (ERR_BAD_ARITY, lambda: cmd_patch(tmp, 10, 1, 1, 7, 0, 1)),
            (ERR_STALE_CAS, lambda: cmd_patch(tmp, 10, 1, 1, 0, 0, 1, expected_root=999999)),
            (ERR_CONFLICT_DIVERGENT, lambda: cmd_patch(tmp, 1, 1, 101, 2, 3, 2002, base_sym_hash=r1["sym_hash"] - 1 if r1["sym_hash"] > 1 else 2)),
            (ERR_DANGLING_EDGE, lambda: cmd_query(tmp, sym_id=9999)),
            (ERR_CYCLE, lambda: cmd_patch(tmp, 10, 1, 1, 0, 0, 1, edge_dsts=[10])),
            (ERR_EFFECT_WIDEN, lambda: cmd_patch(tmp, 10, 1, 1, 0, 7, 1, prev_eff_mask=3)),
            (ERR_BAD_TX, lambda: cmd_patch(tmp, 10, 1, 1, 0, 999, 1)),
            (ERR_BAD_CLI, lambda: cmd_query(os.path.join(tmp, "nonexistent"), want_root=True)),
            (ERR_BAD_SHARD, lambda: validate_shard_id(64)),
            (ERR_BAD_LOCK_ORDER, lambda: validate_lock_order([5, 3])),
        ]
        for expected_code, fn in expect_cases:
            try:
                fn()
            except StoreError as exc:
                assert exc.code == expected_code, f"expected {expected_code}, got {exc.code} ({exc.detail})"
                passed += 1
            else:
                raise AssertionError(f"expected StoreError({expected_code})")

        # 5. Simulated crash recovery: delete refs/main and objects/dag, replay --rebuild-refs
        refs_path = os.path.join(tmp, "refs", "main")
        os.remove(refs_path)
        shutil.rmtree(os.path.join(tmp, "objects", "dag"))
        rep = cmd_replay(tmp, rebuild_refs=True)
        assert rep["replayed_records"] == 6 and rep["root"] == r3["root"]
        q_after = cmd_query(tmp, sym_id=65)
        assert q_after["symbol"]["body_hash"] == 1002
        passed += 1

        # 6. Truncated txlog -> 313 (ERR_TXLOG_REPLAY)
        tx_dir = os.path.join(tmp, "txlog", "shard-01")
        tx_file = sorted(os.listdir(tx_dir))[-1]
        with open(os.path.join(tx_dir, tx_file), "ab") as f:
            f.write(b"partial")
        try:
            cmd_replay(tmp)
        except StoreError as exc:
            assert exc.code == ERR_TXLOG_REPLAY, f"expected 313, got {exc.code}"
            passed += 1
        else:
            raise AssertionError("expected ERR_TXLOG_REPLAY (313)")

        print(f"GS_SYMBOL_STORE_SELFTEST PASS={passed}/{passed} FAIL=0")
        return ERR_OK
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def build_parser():
    p = argparse.ArgumentParser(description="CLI wrapper for Phase 3 64-shard .gs-store/")
    p.add_argument("--self-test", action="store_true", help="Run isolated /tmp/ self-test and exit")
    sub = p.add_subparsers(dest="cmd")

    pq = sub.add_parser("query", help="Query symbol, shard root, or global root")
    pq.add_argument("--store", required=True)
    pq.add_argument("--sym-id", type=int, default=None)
    pq.add_argument("--shard-id", type=int, default=None)
    pq.add_argument("--root", action="store_true")

    pp = sub.add_parser("patch", help="Apply symbol patch transaction")
    pp.add_argument("--store", required=True)
    pp.add_argument("--sym-id", type=int, required=True)
    pp.add_argument("--kind", type=int, required=True)
    pp.add_argument("--name-hash", type=int, required=True)
    pp.add_argument("--arity", type=int, required=True)
    pp.add_argument("--eff-mask", type=int, required=True)
    pp.add_argument("--body-hash", type=int, required=True)
    pp.add_argument("--base-sym-hash", type=int, default=None)
    pp.add_argument("--expected-root", type=int, default=None)
    pp.add_argument("--expected-shard-root", type=int, default=None)
    pp.add_argument("--prev-eff-mask", type=int, default=None)
    pp.add_argument("--tx-hash", type=int, default=None)
    pp.add_argument("--shard-locks", default=None, help="Comma-separated ascending shard lock IDs")
    pp.add_argument("--edge-dsts", default=None, help="Comma-separated destination symbol IDs")

    pr = sub.add_parser("replay", help="Replay and verify all 64 shard txlogs")
    pr.add_argument("--store", required=True)
    pr.add_argument("--rebuild-refs", action="store_true")
    return p


def main(argv=None):
    parser = build_parser()
    args = parser.parse_args(argv)
    if args.self_test:
        return run_self_test()
    if not args.cmd:
        print(json.dumps({"error": ERR_BAD_CLI, "name": ERROR_NAMES[ERR_BAD_CLI], "detail": "missing subcommand"}), file=sys.stderr)
        return ERR_BAD_CLI
    try:
        if args.cmd == "query":
            res = cmd_query(args.store, sym_id=args.sym_id, want_root=args.root, shard_id=args.shard_id)
        elif args.cmd == "patch":
            shard_locks = [int(x) for x in args.shard_locks.split(",") if x.strip()] if args.shard_locks else None
            edge_dsts = [int(x) for x in args.edge_dsts.split(",") if x.strip()] if args.edge_dsts else None
            res = cmd_patch(
                args.store,
                sym_id=args.sym_id,
                kind=args.kind,
                name_hash=args.name_hash,
                arity=args.arity,
                eff_mask=args.eff_mask,
                body_hash=args.body_hash,
                base_sym_hash=args.base_sym_hash,
                expected_root=args.expected_root,
                expected_shard_root=args.expected_shard_root,
                prev_eff_mask=args.prev_eff_mask,
                tx_hash=args.tx_hash,
                shard_locks=shard_locks,
                edge_dsts=edge_dsts,
            )
        elif args.cmd == "replay":
            res = cmd_replay(args.store, rebuild_refs=args.rebuild_refs)
        else:
            raise StoreError(ERR_BAD_CLI, f"unknown subcommand: {args.cmd}")
        print(json.dumps(res, sort_keys=True))
        return ERR_OK
    except StoreError as exc:
        print(
            json.dumps({"error": exc.code, "name": ERROR_NAMES.get(exc.code, "ERR_UNKNOWN"), "detail": exc.detail}, sort_keys=True),
            file=sys.stderr,
        )
        return exc.code


if __name__ == "__main__":
    sys.exit(main())
