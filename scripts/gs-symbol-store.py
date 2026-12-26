#!/usr/bin/env python3
"""Minimal CLI wrapper over the Phase 3 64-shard `.gs-store/` Merkle-DAG layout.

Subcommands:
  query   --store DIR [--sym-id INT | --shard-id INT | --root]
  patch    --store DIR --sym-id INT --kind INT --name-hash INT --arity INT
           --eff-mask INT --body-hash INT [--base-sym-hash INT]
           [--expected-root INT] [--expected-shard-root INT]
           [--prev-eff-mask INT] [--tx-hash INT]
           [--shard-locks CSV] [--commit-mode auto|shard_head|global]
  snapshot --store DIR
  replay   --store DIR [--rebuild-refs]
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
import subprocess
import json
import os
import shutil
import struct
import sys
import tempfile
import threading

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


def _tmp_path(target):
    return f"{target}.tmp.{os.getpid()}.{threading.get_ident()}"


def ensure_store_dirs(store_root):
    for sub in ("objects/sym", "objects/shard", "objects/dag", "refs", "refs/shards", "locks", "txlog"):
        os.makedirs(os.path.join(store_root, sub), exist_ok=True)


def write_cas_object(store_root, kind, obj):
    raw = canonical_bytes(obj)
    digest = hashlib.sha256(raw).hexdigest()
    obj_dir = os.path.join(store_root, "objects", kind, digest[:2])
    os.makedirs(obj_dir, exist_ok=True)
    obj_path = os.path.join(obj_dir, digest)
    if not os.path.exists(obj_path):
        tmp_path = _tmp_path(obj_path)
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


def write_refs_main(store_root, dag_digest, global_root, epoch_seq=None):
    refs_dir = os.path.join(store_root, "refs")
    os.makedirs(refs_dir, exist_ok=True)
    refs_path = os.path.join(refs_dir, "main")
    tmp_path = _tmp_path(refs_path)
    payload = {"dag_obj": dag_digest, "root": global_root, "shards": SHARD_COUNT}
    if epoch_seq is not None:
        payload["epoch_seq"] = epoch_seq
    with open(tmp_path, "wb") as f:
        f.write(canonical_bytes(payload) + b"\n")
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp_path, refs_path)
    return payload


def _shard_head_path(store_root, shard_id):
    validate_shard_id(shard_id)
    return os.path.join(store_root, "refs", "shards", f"shard-{shard_id:02x}")


def write_shard_head(store_root, shard_id, shard_digest, shard_root, seq):
    hpath = _shard_head_path(store_root, shard_id)
    os.makedirs(os.path.dirname(hpath), exist_ok=True)
    tmp_path = _tmp_path(hpath)
    payload = {
        "shard_id": shard_id,
        "shard_obj": shard_digest,
        "shard_root": shard_root,
        "seq": seq,
    }
    with open(tmp_path, "wb") as f:
        f.write(canonical_bytes(payload) + b"\n")
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp_path, hpath)
    return payload


def read_shard_head(store_root, shard_id):
    hpath = _shard_head_path(store_root, shard_id)
    if not os.path.isfile(hpath):
        return None
    with open(hpath, "rb") as f:
        raw = f.read()
    try:
        head = json.loads(raw.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise StoreError(ERR_BAD_HASH, f"corrupted shard head {shard_id:02x}: {exc}")
    if (
        head.get("shard_id") != shard_id
        or "shard_obj" not in head
        or "shard_root" not in head
        or "seq" not in head
    ):
        raise StoreError(ERR_BAD_TX, f"shard head {shard_id:02x} missing required fields")
    return head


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
    tmp_path = _tmp_path(fpath)
    with open(tmp_path, "wb") as f:
        f.write(canonical_bytes(rec) + b"\n")
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp_path, fpath)
    return fpath


@contextlib.contextmanager
def acquire_shard_locks(store_root, shard_ids):
    """Acquire per-shard exclusive locks in strict ascending order without global cas.lock."""
    validate_lock_order(shard_ids)
    locks_dir = os.path.join(store_root, "locks")
    os.makedirs(locks_dir, exist_ok=True)
    fds = []
    try:
        for sid in shard_ids:
            fd = os.open(os.path.join(locks_dir, f"shard-{sid:02x}.lock"), os.O_CREAT | os.O_RDWR, 0o600)
            fcntl.flock(fd, fcntl.LOCK_EX)
            fds.append(fd)
        yield
    finally:
        for fd in reversed(fds):
            try:
                fcntl.flock(fd, fcntl.LOCK_UN)
            finally:
                os.close(fd)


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


def load_effective_shard(store_root, shard_id):
    """Return (shard_obj_digest, shard_root, seq) for shard_id from atomic head or refs/main."""
    head = read_shard_head(store_root, shard_id)
    if head is not None:
        return head["shard_obj"], head["shard_root"], head["seq"]
    ref = read_refs_main(store_root)
    if ref is None:
        return None, GENESIS_ROOT, 0
    dag = read_cas_object(store_root, "dag", ref["dag_obj"])
    seqs = dag.get("shard_seqs", [0] * SHARD_COUNT)
    return dag["shards"][shard_id], dag["shard_roots"][shard_id], seqs[shard_id]


def load_effective_dag(store_root):
    """Overlay atomic per-shard heads on top of refs/main DAG and return (dag, epoch_dirty, dirty_count)."""
    dag = load_or_init_dag(store_root)
    shards = list(dag["shards"])
    shard_roots = list(dag["shard_roots"])
    shard_seqs = list(dag.get("shard_seqs", [0] * SHARD_COUNT))
    dirty_count = 0
    shards_dir = os.path.join(store_root, "refs", "shards")
    if os.path.isdir(shards_dir):
        for sid in range(SHARD_COUNT):
            head = read_shard_head(store_root, sid)
            if head is None:
                continue
            if head["seq"] > shard_seqs[sid] or (
                head["seq"] == shard_seqs[sid] and head["shard_root"] != shard_roots[sid]
            ):
                shards[sid] = head["shard_obj"]
                shard_roots[sid] = head["shard_root"]
                shard_seqs[sid] = head["seq"]
                dirty_count += 1
    live_root = compute_global_root(shard_roots)
    effective = {
        "shards": shards,
        "shard_roots": shard_roots,
        "shard_seqs": shard_seqs,
        "root": live_root,
    }
    return effective, (dirty_count > 0), dirty_count


def cmd_query(store_root, sym_id=None, want_root=False, shard_id=None):
    if not os.path.isdir(store_root):
        raise StoreError(ERR_BAD_CLI, f"store not found: {store_root}")
    ref = read_refs_main(store_root)
    if shard_id is not None:
        validate_shard_id(shard_id)
        s_obj, s_root, s_seq = load_effective_shard(store_root, shard_id)
        dag_eff, epoch_dirty, _ = load_effective_dag(store_root)
        return {
            "status": "ok",
            "root": dag_eff["root"],
            "shard_id": shard_id,
            "shard_root": s_root,
            "shard_seq": s_seq,
            "shard_obj": s_obj,
            "shards": SHARD_COUNT,
            "dag_obj": ref["dag_obj"] if ref else None,
            "epoch_dirty": epoch_dirty,
        }
    dag, epoch_dirty, dirty_count = load_effective_dag(store_root)
    has_any = (ref is not None) or any(s is not None for s in dag["shards"])
    if not has_any:
        if want_root or sym_id is None:
            return {"status": "ok", "root": GENESIS_ROOT, "shards": SHARD_COUNT, "dag_obj": None, "epoch_dirty": False}
        raise StoreError(ERR_DANGLING_EDGE, f"symbol {sym_id} not found (empty store)")
    recomputed = compute_global_root(dag["shard_roots"])
    if recomputed != dag["root"]:
        raise StoreError(ERR_BAD_HASH, f"global root mismatch: {recomputed} != {dag['root']}")
    if want_root or sym_id is None:
        return {
            "status": "ok",
            "root": dag["root"],
            "dag_obj": ref["dag_obj"] if ref else None,
            "shards": SHARD_COUNT,
            "non_empty_shards": sum(1 for s in dag["shards"] if s is not None),
            "epoch_dirty": epoch_dirty,
            "dirty_shards": dirty_count,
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
    commit_mode="auto",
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

    if commit_mode not in ("auto", "shard_head", "global"):
        raise StoreError(ERR_BAD_CLI, f"invalid commit_mode={commit_mode}")
    if commit_mode == "shard_head":
        if expected_root is not None or len(lock_list) != 1 or lock_list[0] != sid:
            raise StoreError(
                ERR_BAD_TX,
                "commit_mode=shard_head requires single target shard and no global expected_root",
            )
        use_shard_head = True
    elif commit_mode == "global":
        use_shard_head = False
    else:
        use_shard_head = (expected_root is None and len(lock_list) == 1 and lock_list[0] == sid)

    def _apply_symbol_update(shard_digest, cur_shard_root, prev_seq, cur_root_for_ret):
        if expected_shard_root is not None and expected_shard_root != cur_shard_root:
            raise StoreError(
                ERR_STALE_CAS,
                f"expected_shard_root={expected_shard_root} != current={cur_shard_root} (shard={sid})",
            )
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
                    return None, None, None, None, {
                        "status": "ok",
                        "idempotent": True,
                        "sym_id": sym_id,
                        "shard_id": sid,
                        "shard_root": cur_shard_root,
                        "sym_hash": new_sym_h,
                        "root": cur_root_for_ret,
                    }
                if base_sym_hash != 0 and cur_sym_h != 0:
                    raise StoreError(
                        ERR_CONFLICT_DIVERGENT,
                        f"divergent patch on sym_id={sym_id}: base={base_sym_hash} cur={cur_sym_h} new={new_sym_h}",
                    )
                raise StoreError(ERR_STALE_CAS, f"base_sym_hash={base_sym_hash} != current={cur_sym_h}")
        elif cur_sym_h == new_sym_h:
            return None, None, None, None, {
                "status": "ok",
                "idempotent": True,
                "sym_id": sym_id,
                "shard_id": sid,
                "shard_root": cur_shard_root,
                "sym_hash": new_sym_h,
                "root": cur_root_for_ret,
            }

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
        new_seq = prev_seq + 1
        rec = {
            "shard_id": sid,
            "seq": new_seq,
            "prev_seq": prev_seq,
            "tx_hash": tx_hash,
            "base_root": cur_shard_root,
            "new_root": new_shard_root,
            "record_hash": txlog_hash(sid, new_seq, tx_hash, new_shard_root),
            "shard_obj": new_shard_digest,
        }
        write_txlog_record(store_root, rec)
        write_shard_head(store_root, sid, new_shard_digest, new_shard_root, new_seq)
        return new_shard_digest, new_shard_root, new_seq, rec, None

    if use_shard_head:
        with acquire_shard_locks(store_root, [sid]):
            shard_digest, cur_shard_root, prev_seq = load_effective_shard(store_root, sid)
            new_shard_digest, new_shard_root, new_seq, _, idem = _apply_symbol_update(
                shard_digest, cur_shard_root, prev_seq, None
            )
            if idem is not None:
                idem["commit_path"] = "shard_head"
                idem["epoch_pending"] = True
                return idem
        return {
            "status": "ok",
            "idempotent": False,
            "commit_path": "shard_head",
            "epoch_pending": True,
            "sym_id": sym_id,
            "shard_id": sid,
            "shard_root": new_shard_root,
            "seq": new_seq,
            "sym_hash": new_sym_h,
            "sym_obj": sym_digest,
            "shard_obj": new_shard_digest,
            "dag_obj": None,
            "root": None,
        }

    with acquire_store_lock(store_root, lock_list):
        dag, _, _ = load_effective_dag(store_root)
        cur_root = dag["root"]
        if expected_root is not None and expected_root != cur_root:
            raise StoreError(ERR_STALE_CAS, f"expected_root={expected_root} != current={cur_root}")

        cur_shard_root = dag["shard_roots"][sid]
        prev_seq = dag.get("shard_seqs", [0] * SHARD_COUNT)[sid]
        new_shard_digest, new_shard_root, new_seq, _, idem = _apply_symbol_update(
            dag["shards"][sid], cur_shard_root, prev_seq, cur_root
        )
        if idem is not None:
            idem["commit_path"] = "global"
            idem["epoch_pending"] = False
            return idem

        new_shards = list(dag["shards"])
        new_shard_roots = list(dag["shard_roots"])
        new_shard_seqs = list(dag.get("shard_seqs", [0] * SHARD_COUNT))
        new_shards[sid] = new_shard_digest
        new_shard_roots[sid] = new_shard_root
        new_shard_seqs[sid] = new_seq
        new_global_root = compute_global_root(new_shard_roots)

        new_dag = {
            "shards": new_shards,
            "shard_roots": new_shard_roots,
            "shard_seqs": new_shard_seqs,
            "root": new_global_root,
        }
        new_dag_digest = write_cas_object(store_root, "dag", new_dag)
        prev_ref = read_refs_main(store_root)
        epoch_seq = (prev_ref.get("epoch_seq", 0) + 1) if prev_ref else 1
        write_refs_main(store_root, new_dag_digest, new_global_root, epoch_seq=epoch_seq)

    return {
        "status": "ok",
        "idempotent": False,
        "commit_path": "global",
        "epoch_pending": False,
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


def cmd_snapshot_epoch(store_root):
    """Batch-commit all atomic per-shard heads into a single refs/main Merkle root snapshot."""
    if not os.path.isdir(store_root):
        raise StoreError(ERR_BAD_CLI, f"store not found: {store_root}")
    ensure_store_dirs(store_root)
    with acquire_store_lock(store_root, []):
        dag, _, dirty_count = load_effective_dag(store_root)
        prev_ref = read_refs_main(store_root)
        epoch_seq = (prev_ref.get("epoch_seq", 0) + 1) if prev_ref else 1
        global_root = dag["root"]
        dag_digest = write_cas_object(store_root, "dag", dag)
        write_refs_main(store_root, dag_digest, global_root, epoch_seq=epoch_seq)
    return {
        "status": "ok",
        "root": global_root,
        "dag_obj": dag_digest,
        "epoch_seq": epoch_seq,
        "dirty_shards_flushed": dirty_count,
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
            write_refs_main(store_root, dag_digest, global_root, epoch_seq=1)
            for sid in range(SHARD_COUNT):
                if reconstructed_shards[sid] is not None:
                    write_shard_head(
                        store_root,
                        sid,
                        reconstructed_shards[sid],
                        reconstructed_roots[sid],
                        reconstructed_seqs[sid],
                    )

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
        assert r3["commit_path"] == "shard_head" and r3["epoch_pending"] is True and r3["root"] is None
        qr_dirty = cmd_query(tmp, want_root=True)
        assert qr_dirty["epoch_dirty"] is True
        snap = cmd_snapshot_epoch(tmp)
        assert snap["status"] == "ok" and snap["root"] == qr_dirty["root"] and snap["dirty_shards_flushed"] >= 1
        assert snap["epoch_seq"] == 1
        snap2 = cmd_snapshot_epoch(tmp)
        assert snap2["epoch_seq"] == 2 and snap2["root"] == snap["root"]
        qr = cmd_query(tmp, want_root=True)
        assert qr["root"] == snap["root"] and qr["epoch_dirty"] is False
        passed += 1

        # 2b. Shard-local expected_shard_root CAS: disjoint shard edits survive global root change
        qs42_before = cmd_query(tmp, shard_id=42)
        assert qs42_before["shard_root"] == r3["shard_root"]
        # Advance shard 10 (changes global root, NOT shard 42 root)
        r_other = cmd_patch(tmp, sym_id=10, kind=1, name_hash=110, arity=0, eff_mask=0, body_hash=1010)
        assert cmd_query(tmp, want_root=True)["root"] != snap["root"]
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
        assert dup["idempotent"] is True and dup["shard_root"] == r3["shard_root"]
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
            (ERR_BAD_LOCK_ORDER, lambda: validate_lock_order([5, 5])),
            (ERR_BAD_LOCK_ORDER, lambda: acquire_shard_locks(tmp, [5, 3]).__enter__()),
            (ERR_BAD_TX, lambda: cmd_patch(tmp, 10, 1, 1, 0, 0, 1, expected_root=999999, commit_mode="shard_head")),
        ]
        for expected_code, fn in expect_cases:
            try:
                fn()
            except StoreError as exc:
                assert exc.code == expected_code, f"expected {expected_code}, got {exc.code} ({exc.detail})"
                passed += 1
            else:
                raise AssertionError(f"expected StoreError({expected_code})")

        # 5. Simulated crash recovery: delete refs/main, refs/shards, and objects/dag, replay --rebuild-refs
        pre_crash_root = cmd_query(tmp, want_root=True)["root"]
        refs_path = os.path.join(tmp, "refs", "main")
        os.remove(refs_path)
        shutil.rmtree(os.path.join(tmp, "refs", "shards"))
        shutil.rmtree(os.path.join(tmp, "objects", "dag"))
        rep = cmd_replay(tmp, rebuild_refs=True)
        assert rep["replayed_records"] == 6 and rep["root"] == pre_crash_root
        q_after = cmd_query(tmp, sym_id=65)
        assert q_after["symbol"]["body_hash"] == 1002
        passed += 1

        # 6. Txlog tamper checks: non-monotonic seq, record_hash mismatch, shard_root mismatch, truncation
        tx_dir = os.path.join(tmp, "txlog", "shard-01")
        tx_file = sorted(os.listdir(tx_dir))[-1]
        tx_path = os.path.join(tx_dir, tx_file)
        with open(tx_path, "rb") as f:
            orig_tx_raw = f.read()
        orig_rec = json.loads(orig_tx_raw.decode("utf-8"))

        # 6a. Non-monotonic seq -> 313 (ERR_TXLOG_REPLAY, non_monotonic)
        bad_seq_rec = dict(orig_rec)
        bad_seq_rec["seq"] = orig_rec["seq"] + 1
        bad_seq_rec["record_hash"] = txlog_hash(
            bad_seq_rec["shard_id"], bad_seq_rec["seq"], bad_seq_rec["tx_hash"], bad_seq_rec["new_root"]
        )
        with open(tx_path, "wb") as f:
            f.write(canonical_bytes(bad_seq_rec) + b"\n")
        try:
            cmd_replay(tmp)
        except StoreError as exc:
            assert exc.code == ERR_TXLOG_REPLAY and "non_monotonic" in exc.detail, f"expected 313 non_monotonic, got {exc.code} {exc.detail}"
            passed += 1
        else:
            raise AssertionError("expected ERR_TXLOG_REPLAY (313) for non_monotonic seq")

        # 6b. record_hash mismatch -> 313 (ERR_TXLOG_REPLAY)
        bad_hash_rec = dict(orig_rec)
        bad_hash_rec["record_hash"] = (orig_rec["record_hash"] ^ 1) or 1
        with open(tx_path, "wb") as f:
            f.write(canonical_bytes(bad_hash_rec) + b"\n")
        try:
            cmd_replay(tmp)
        except StoreError as exc:
            assert exc.code == ERR_TXLOG_REPLAY, f"expected 313 for record_hash, got {exc.code}"
            passed += 1
        else:
            raise AssertionError("expected ERR_TXLOG_REPLAY (313) for record_hash mismatch")

        # 6c. shard_root mismatch against shard CAS object -> 302 (ERR_BAD_HASH)
        bad_root_rec = dict(orig_rec)
        bad_root_val = (orig_rec["new_root"] ^ 1) or 1
        bad_root_rec["new_root"] = bad_root_val
        bad_root_rec["record_hash"] = txlog_hash(
            bad_root_rec["shard_id"], bad_root_rec["seq"], bad_root_rec["tx_hash"], bad_root_val
        )
        with open(tx_path, "wb") as f:
            f.write(canonical_bytes(bad_root_rec) + b"\n")
        try:
            cmd_replay(tmp)
        except StoreError as exc:
            assert exc.code == ERR_BAD_HASH, f"expected 302 for shard_root_mismatch, got {exc.code}"
            passed += 1
        else:
            raise AssertionError("expected ERR_BAD_HASH (302) for shard_root mismatch")

        # 6d. Truncated txlog (missing trailing newline) -> 313 (ERR_TXLOG_REPLAY, truncated)
        with open(tx_path, "wb") as f:
            f.write(orig_tx_raw.rstrip(b"\n"))
        try:
            cmd_replay(tmp)
        except StoreError as exc:
            assert exc.code == ERR_TXLOG_REPLAY and "truncated" in exc.detail, f"expected 313 truncated, got {exc.code} {exc.detail}"
            passed += 1
        else:
            raise AssertionError("expected ERR_TXLOG_REPLAY (313) for missing trailing newline")

        # 6e. Corrupt JSON txlog -> 313 (ERR_TXLOG_REPLAY)
        with open(tx_path, "wb") as f:
            f.write(orig_tx_raw + b"partial")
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


DEFAULT_NATIVE_ENGINE = os.path.normpath(
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tools", "gs-symbol-store", "gs_symstore_engine.elf")
)
CAS_NATIVE_ENGINE = os.path.normpath(
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".gs-cache", "cas", "gs_symstore_engine.elf")
)


def resolve_native_engine(elf_path=None):
    """Resolve gs_symstore_engine.elf: explicit arg > env override > CAS > tools path."""
    if elf_path:
        return elf_path
    env_elf = os.environ.get("GS_SYMSTORE_ENGINE_ELF")
    if env_elf is not None and env_elf != "":
        return env_elf
    if os.path.isfile(CAS_NATIVE_ENGINE):
        return CAS_NATIVE_ENGINE
    return DEFAULT_NATIVE_ENGINE


class NativeShardEngine:
    """Persistent stdin/stdout pipe client for the zero-libc pure-GS shard engine."""

    def __init__(self, store_root, elf_path=None):
        self.store_root = store_root
        self.elf_path = resolve_native_engine(elf_path)
        if not os.path.isfile(self.elf_path):
            raise StoreError(ERR_BAD_CLI, f"native engine not found: {self.elf_path}")
        ensure_store_dirs(store_root)
        self.proc = subprocess.Popen(
            [self.elf_path, "serve", store_root],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            bufsize=1,
        )

    def _send(self, line):
        if self.proc.poll() is not None:
            raise StoreError(ERR_BAD_CLI, "native engine exited unexpectedly")
        self.proc.stdin.write(line + "\n")
        self.proc.stdin.flush()
        resp = self.proc.stdout.readline()
        if not resp:
            raise StoreError(ERR_BAD_CLI, "native engine closed stdout")
        return resp.strip()

    def patch(
        self,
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
        commit_mode="shard_head",
    ):
        new_sym_h = hash_symbol(kind, name_hash, arity, eff_mask, body_hash)
        if tx_hash is None:
            tx_hash = mix_step(mix_step(19937, sym_id + 1), new_sym_h)
            tx_hash = 1 if tx_hash == 0 else tx_hash
        cm = 1 if commit_mode == "global" else 0
        line = (
            f"PATCH {sym_id} {kind} {name_hash} {arity} {eff_mask} {body_hash} "
            f"{-1 if base_sym_hash is None else base_sym_hash} "
            f"{-1 if expected_root is None else expected_root} "
            f"{-1 if expected_shard_root is None else expected_shard_root} "
            f"{-1 if prev_eff_mask is None else prev_eff_mask} "
            f"{tx_hash} {cm}"
        )
        parts = self._send(line).split()
        if parts[0] == "ERR":
            code = int(parts[1])
            raise StoreError(code, ERROR_NAMES.get(code, f"ERR_{code}"))
        if parts[0] == "OK" and len(parts) >= 8:
            # Protocol: OK <idemp> <sym_id> <sid> <sroot> <sym_hash> <groot> <seq>
            idemp, r_sym_id, sid, sroot, shash, groot, seq = map(int, parts[1:8])
            return {
                "status": "ok",
                "engine": "native",
                "idempotent": bool(idemp),
                "sym_id": r_sym_id,
                "shard_id": sid,
                "shard_root": sroot,
                "sym_hash": shash,
                "seq": seq,
                "root": None if cm == 0 else groot,
                "commit_path": "native_global" if cm == 1 else "native_shard_head",
                "epoch_pending": (cm == 0),
            }
        raise StoreError(ERR_BAD_CLI, f"unexpected PATCH response: {' '.join(parts)}")

    def query_root(self):
        parts = self._send("QUERY_ROOT").split()
        if parts[0] == "ERR":
            raise StoreError(int(parts[1]), "query_root failed")
        if parts[0] != "OK" or len(parts) < 2:
            raise StoreError(ERR_BAD_CLI, f"unexpected QUERY_ROOT response: {' '.join(parts)}")
        return {"status": "ok", "engine": "native", "root": int(parts[1])}

    def query_shard(self, shard_id):
        parts = self._send(f"QUERY_SHARD {shard_id}").split()
        if parts[0] == "ERR":
            raise StoreError(int(parts[1]), "query_shard failed")
        if parts[0] != "OK" or len(parts) < 5:
            raise StoreError(ERR_BAD_CLI, f"unexpected QUERY_SHARD response: {' '.join(parts)}")
        return {
            "status": "ok",
            "engine": "native",
            "shard_id": int(parts[1]),
            "shard_root": int(parts[2]),
            "seq": int(parts[3]),
            "count": int(parts[4]),
        }

    def query_sym(self, sym_id):
        parts = self._send(f"QUERY_SYM {sym_id}").split()
        if parts[0] == "ERR":
            raise StoreError(int(parts[1]), "query_sym failed")
        if parts[0] != "OK" or len(parts) < 10:
            raise StoreError(ERR_BAD_CLI, f"unexpected QUERY_SYM response: {' '.join(parts)}")
        # Protocol: OK <sym_id> <sid> <sroot> <kind> <name_h> <arity> <eff> <body_h> <sym_h>
        r_sym_id, sid, sroot, kind, name_h, arity, eff, body_h, sym_h = map(int, parts[1:10])
        return {
            "status": "ok",
            "engine": "native",
            "sym_id": r_sym_id,
            "shard_id": sid,
            "shard_root": sroot,
            "symbol": {
                "sym_id": r_sym_id,
                "kind": kind,
                "name_hash": name_h,
                "arity": arity,
                "eff_mask": eff,
                "body_hash": body_h,
                "sym_hash": sym_h,
            },
        }

    def snapshot(self):
        parts = self._send("SNAPSHOT").split()
        if parts[0] == "ERR":
            raise StoreError(int(parts[1]), "snapshot failed")
        if parts[0] != "OK" or len(parts) < 3:
            raise StoreError(ERR_BAD_CLI, f"unexpected SNAPSHOT response: {' '.join(parts)}")
        return {
            "status": "ok",
            "engine": "native",
            "root": int(parts[1]),
            "dirty_shards_flushed": int(parts[2]),
        }

    def compact(self):
        parts = self._send("COMPACT").split()
        if parts[0] == "ERR":
            raise StoreError(int(parts[1]), "compact failed")
        if parts[0] != "OK" or len(parts) < 5:
            raise StoreError(ERR_BAD_CLI, f"unexpected COMPACT response: {' '.join(parts)}")
        # Protocol: OK <groot> <epoch> <total_syms> <snap_bytes>
        return {
            "status": "ok",
            "engine": "native",
            "root": int(parts[1]),
            "epoch": int(parts[2]),
            "total_syms": int(parts[3]),
            "snapshot_bytes": int(parts[4]),
            "wal_rotated": True,
        }

    def replay(self, rebuild_refs=False):
        parts = self._send(f"REPLAY {1 if rebuild_refs else 0}").split()
        if parts[0] == "ERR":
            raise StoreError(int(parts[1]), "replay failed")
        if parts[0] != "OK" or len(parts) < 3:
            raise StoreError(ERR_BAD_CLI, f"unexpected REPLAY response: {' '.join(parts)}")
        return {
            "status": "ok",
            "engine": "native",
            "root": int(parts[1]),
            "replayed_records": int(parts[2]),
            "rebuilt_refs": rebuild_refs,
        }

    def close(self):
        if self.proc.poll() is None:
            try:
                self.proc.stdin.write("QUIT\n")
                self.proc.stdin.flush()
            except OSError:
                pass
            try:
                self.proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                self.proc.kill()

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb):
        self.close()


def build_parser():
    p = argparse.ArgumentParser(description="CLI wrapper for Phase 3 64-shard .gs-store/")
    p.add_argument("--self-test", action="store_true", help="Run isolated /tmp/ self-test and exit")
    p.add_argument(
        "--engine",
        choices=("auto", "native", "python"),
        default="auto",
        help="Execution engine: auto (prefer zero-libc pure-GS when available, explicit python_fallback otherwise), native, or python",
    )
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
    pp.add_argument(
        "--commit-mode",
        choices=("auto", "shard_head", "global"),
        default="auto",
        help="Commit path: auto (per-shard head for single-shard without expected-root), shard_head, or global",
    )

    ps = sub.add_parser("snapshot", help="Flush atomic per-shard heads into a refs/main epoch Merkle root snapshot")
    ps.add_argument("--store", required=True)

    pc = sub.add_parser("compact", help="Write GSNP v1 binary snapshot checkpoint and atomically rotate engine.wal")
    pc.add_argument("--store", required=True)

    pr = sub.add_parser("replay", help="Replay and verify all 64 shard txlogs (or snapshot+delta WAL on native engine)")
    pr.add_argument("--store", required=True)
    pr.add_argument("--rebuild-refs", action="store_true")

    for hname in ("health", "audit"):
        ph = sub.add_parser(hname, help="Read-only GSNP v1 snapshot, WAL chain, and shard distribution audit")
        ph.add_argument("--store", required=True)
        ph.add_argument("--strict", action="store_true", help="Exit 313 if snapshot or WAL integrity check fails")
    return p


SNAP_MAGIC = 1196641872
SNAP_END_MAGIC = 1196639556
SNAP_VERSION = 1
SNAP_HDR_BYTES = 64
SNAP_SHARD_META_BYTES = SHARD_COUNT * 40
SNAP_SYM_REC_BYTES = 56
SNAP_MAX_SLOTS = 256
COMPACT_WAL_BYTES_THRESHOLD = 65536
COMPACT_WAL_RECORDS_THRESHOLD = 1000


def _verify_snapshot_payload_checksum(data, plen):
    nwords = plen // 8
    p = HASH_MOD
    acc = 216613626
    for v in struct.unpack_from(f"<{nwords}q", data, SNAP_HDR_BYTES):
        acc = (acc * HASH_MUL + (v % p) + 17) % p
    return 1 if acc == 0 else acc


def _read_verified_snapshot(store_root, require_empty_wal=True):
    """Read and fail-closed verify GSNP v1 refs/snapshot.bin.

    Returns None when require_empty_wal is True and engine.wal is non-empty,
    or when snapshot.bin does not exist. Raises StoreError(313) on corruption.
    """
    wal_path = os.path.join(store_root, "txlog", "engine.wal")
    if require_empty_wal and os.path.exists(wal_path) and os.path.getsize(wal_path) > 0:
        return None
    snap_path = os.path.join(store_root, "refs", "snapshot.bin")
    if not os.path.isfile(snap_path):
        return None
    with open(snap_path, "rb") as f:
        data = f.read()
    min_sz = SNAP_HDR_BYTES + SNAP_SHARD_META_BYTES + 16
    if len(data) < min_sz:
        raise StoreError(ERR_TXLOG_REPLAY, "snapshot.bin truncated")
    magic, ver, epoch, nsh, total_syms, groot, plen, hsum = struct.unpack_from("<8q", data, 0)
    expected_plen = SNAP_SHARD_META_BYTES + total_syms * SNAP_SYM_REC_BYTES
    if (
        magic != SNAP_MAGIC
        or ver != SNAP_VERSION
        or nsh != SHARD_COUNT
        or epoch < 1
        or total_syms < 0
        or plen != expected_plen
        or len(data) != SNAP_HDR_BYTES + plen + 16
    ):
        raise StoreError(ERR_TXLOG_REPLAY, "snapshot.bin header invalid")
    acc_h = SNAP_MAGIC
    for v in (ver, epoch, nsh, total_syms, groot, plen):
        acc_h = mix_step(acc_h, v)
    exp_hsum = 1 if acc_h == 0 else acc_h
    if hsum != exp_hsum:
        raise StoreError(ERR_TXLOG_REPLAY, "snapshot.bin header checksum mismatch")
    psum, end_magic = struct.unpack_from("<2q", data, SNAP_HDR_BYTES + plen)
    if end_magic != SNAP_END_MAGIC:
        raise StoreError(ERR_TXLOG_REPLAY, "snapshot.bin trailer magic mismatch")
    if psum != _verify_snapshot_payload_checksum(data, plen):
        raise StoreError(ERR_TXLOG_REPLAY, "snapshot.bin payload checksum mismatch")
    shards = [
        struct.unpack_from("<5q", data, SNAP_HDR_BYTES + sid * 40)
        for sid in range(SHARD_COUNT)
    ]
    return {
        "data": data,
        "epoch": epoch,
        "total_syms": total_syms,
        "root": groot,
        "plen": plen,
        "size": len(data),
        "shards": shards,
    }


def _try_read_snapshot_fast(store_root, shard_id=None, sym_id=None):
    """Unified fail-closed fast-path for query --root / --shard-id / --sym-id when WAL is empty."""
    snap = _read_verified_snapshot(store_root, require_empty_wal=True)
    if snap is None:
        return None
    if sym_id is not None:
        if not isinstance(sym_id, int) or sym_id < 0:
            raise StoreError(ERR_BAD_HASH, f"invalid sym_id={sym_id}")
        sid = sym_shard_id(sym_id)
        sroot, _sseq, scnt, _schain, _sflags = snap["shards"][sid]
        prior_syms = sum(snap["shards"][i][2] for i in range(sid))
        base_off = SNAP_HDR_BYTES + SNAP_SHARD_META_BYTES + prior_syms * SNAP_SYM_REC_BYTES
        data = snap["data"]
        for i in range(scnt):
            r_sym_id, kind, name_h, arity, eff, body_h, sym_h = struct.unpack_from(
                "<7q", data, base_off + i * SNAP_SYM_REC_BYTES
            )
            if r_sym_id == sym_id:
                return {
                    "status": "ok",
                    "engine": "native",
                    "fast_path": "snapshot_verified",
                    "sym_id": r_sym_id,
                    "shard_id": sid,
                    "shard_root": sroot,
                    "epoch": snap["epoch"],
                    "symbol": {
                        "sym_id": r_sym_id,
                        "kind": kind,
                        "name_hash": name_h,
                        "arity": arity,
                        "eff_mask": eff,
                        "body_hash": body_h,
                        "sym_hash": sym_h,
                    },
                }
        raise StoreError(ERR_DANGLING_EDGE, f"symbol {sym_id} not found in shard {sid}")
    if shard_id is None:
        return {
            "status": "ok",
            "engine": "native",
            "fast_path": "snapshot_verified",
            "root": snap["root"],
            "epoch": snap["epoch"],
            "total_syms": snap["total_syms"],
        }
    validate_shard_id(shard_id)
    sroot, sseq, scnt, _schain, _sflags = snap["shards"][shard_id]
    return {
        "status": "ok",
        "engine": "native",
        "fast_path": "snapshot_verified",
        "shard_id": shard_id,
        "shard_root": sroot,
        "seq": sseq,
        "count": scnt,
        "epoch": snap["epoch"],
    }


def _audit_wal_chain(wal_path, snap_seqs=None):
    if not os.path.isfile(wal_path):
        return {"exists": False, "bytes": 0, "records": 0, "delta_records": 0, "already_checkpointed": 0, "valid": True}
    wal_bytes = os.path.getsize(wal_path)
    if wal_bytes == 0:
        return {"exists": True, "bytes": 0, "records": 0, "delta_records": 0, "already_checkpointed": 0, "valid": True}
    records = 0
    delta_records = 0
    already_cp = 0
    try:
        with open(wal_path, "r", encoding="utf-8", errors="strict") as f:
            for lineno, raw in enumerate(f, 1):
                line = raw.strip()
                if not line:
                    continue
                parts = line.split()
                if len(parts) != 12:
                    return {
                        "exists": True, "bytes": wal_bytes, "records": records,
                        "delta_records": delta_records, "already_checkpointed": already_cp,
                        "valid": False, "error_code": ERR_TXLOG_REPLAY,
                        "error_detail": f"WAL line {lineno}: expected 12 fields, got {len(parts)}",
                    }
                try:
                    sid, seq, sym_id, _kind, _nh, _ar, _eff, _bh, _sh, tx_h, new_root, chain = map(int, parts)
                except ValueError:
                    return {
                        "exists": True, "bytes": wal_bytes, "records": records,
                        "delta_records": delta_records, "already_checkpointed": already_cp,
                        "valid": False, "error_code": ERR_TXLOG_REPLAY,
                        "error_detail": f"WAL line {lineno}: non-integer field",
                    }
                if sid < 0 or sid >= SHARD_COUNT or seq < 1 or sym_id < 0 or chain < 1:
                    return {
                        "exists": True, "bytes": wal_bytes, "records": records,
                        "delta_records": delta_records, "already_checkpointed": already_cp,
                        "valid": False, "error_code": ERR_TXLOG_REPLAY,
                        "error_detail": f"WAL line {lineno}: field out of range",
                    }
                if txlog_hash(sid, seq, tx_h, new_root) != chain:
                    return {
                        "exists": True, "bytes": wal_bytes, "records": records,
                        "delta_records": delta_records, "already_checkpointed": already_cp,
                        "valid": False, "error_code": ERR_TXLOG_REPLAY,
                        "error_detail": f"WAL line {lineno}: txlog_hash chain mismatch",
                    }
                records += 1
                if snap_seqs is not None and seq <= snap_seqs[sid]:
                    already_cp += 1
                else:
                    delta_records += 1
    except UnicodeDecodeError as exc:
        return {
            "exists": True, "bytes": wal_bytes, "records": records,
            "delta_records": delta_records, "already_checkpointed": already_cp,
            "valid": False, "error_code": ERR_TXLOG_REPLAY,
            "error_detail": f"WAL decode error: {exc}",
        }
    return {
        "exists": True, "bytes": wal_bytes, "records": records,
        "delta_records": delta_records, "already_checkpointed": already_cp,
        "valid": True,
    }


def cmd_health(store_root):
    """Read-only GSNP v1 snapshot, WAL chain, shard distribution, and compaction audit."""
    if not os.path.isdir(store_root):
        raise StoreError(ERR_BAD_CLI, f"store not found: {store_root}")
    snap = None
    snap_info = {"exists": False, "valid": True}
    snap_seqs = None
    snap_path = os.path.join(store_root, "refs", "snapshot.bin")
    if os.path.isfile(snap_path):
        try:
            snap = _read_verified_snapshot(store_root, require_empty_wal=False)
            snap_seqs = [s[1] for s in snap["shards"]]
            snap_info = {
                "exists": True,
                "valid": True,
                "version": SNAP_VERSION,
                "bytes": snap["size"],
                "epoch": snap["epoch"],
                "total_syms": snap["total_syms"],
                "root": snap["root"],
            }
        except StoreError as exc:
            snap_info = {
                "exists": True,
                "valid": False,
                "bytes": os.path.getsize(snap_path),
                "error_code": exc.code,
                "error_detail": exc.detail,
            }
    wal_info = _audit_wal_chain(os.path.join(store_root, "txlog", "engine.wal"), snap_seqs=snap_seqs)
    shards_info = None
    compact_reasons = []
    if snap is not None:
        counts = [s[2] for s in snap["shards"]]
        non_empty = sum(1 for c in counts if c > 0)
        min_c = min(counts)
        max_c = max(counts)
        avg_c = round(sum(counts) / SHARD_COUNT, 2)
        max_slot_pct = round(max_c / SNAP_MAX_SLOTS * 100.0, 1)
        skew = round(max_c / avg_c, 2) if avg_c > 0 else 0.0
        shards_info = {
            "total_shards": SHARD_COUNT,
            "non_empty_shards": non_empty,
            "min_syms": min_c,
            "max_syms": max_c,
            "avg_syms": avg_c,
            "max_slot_pct": max_slot_pct,
            "skew_ratio": skew,
        }
        if max_slot_pct >= 80.0:
            compact_reasons.append(f"shard_slot_utilization_high:{max_slot_pct}%")
        if wal_info["bytes"] > snap["size"] // 2 and wal_info["bytes"] > 0:
            compact_reasons.append("wal_exceeds_half_snapshot")
    elif wal_info["bytes"] > 0:
        compact_reasons.append("no_snapshot_with_wal")
    if wal_info["bytes"] >= COMPACT_WAL_BYTES_THRESHOLD:
        compact_reasons.append(f"wal_bytes_ge_{COMPACT_WAL_BYTES_THRESHOLD}")
    if wal_info["records"] >= COMPACT_WAL_RECORDS_THRESHOLD:
        compact_reasons.append(f"wal_records_ge_{COMPACT_WAL_RECORDS_THRESHOLD}")
    if wal_info.get("already_checkpointed", 0) > 0:
        compact_reasons.append("wal_contains_checkpointed_records")
    wal_to_snap_ratio = (
        round(wal_info["bytes"] / snap["size"], 3)
        if snap is not None and snap["size"] > 0
        else None
    )
    healthy = bool(snap_info["valid"] and wal_info["valid"])
    return {
        "status": "ok" if healthy else "degraded",
        "healthy": healthy,
        "store": store_root,
        "snapshot": snap_info,
        "wal": wal_info,
        "shards": shards_info,
        "wal_to_snapshot_ratio": wal_to_snap_ratio,
        "compact_recommended": bool(compact_reasons),
        "compact_reasons": compact_reasons,
    }


class SymbolStoreClient:
    """Reusable Python SDK over a 64-shard pure-GS symbol store."""

    def __init__(self, store_root, engine="auto", elf_path=None):
        self.store_root = str(store_root)
        self.engine = engine
        self.elf_path = elf_path or resolve_native_engine()

    def _use_native(self):
        if self.engine == "python":
            return False
        if self.engine == "native":
            if not os.path.isfile(self.elf_path):
                raise StoreError(ERR_BAD_CLI, f"native engine missing: {self.elf_path}")
            return True
        return os.path.isfile(self.elf_path)

    @contextlib.contextmanager
    def session(self, auto_replay=True):
        """Open a persistent NativeShardEngine pipe session for batched ops."""
        if not self._use_native():
            raise StoreError(ERR_BAD_CLI, "session() requires native engine ELF")
        with NativeShardEngine(self.store_root, elf_path=self.elf_path) as eng:
            if auto_replay:
                eng.replay(rebuild_refs=False)
            yield eng

    def query_root(self):
        if self._use_native():
            fast = _try_read_snapshot_fast(self.store_root)
            if fast is not None:
                return fast
            with self.session() as eng:
                return eng.query_root()
        return cmd_query(self.store_root, want_root=True)

    def query_shard(self, shard_id):
        if self._use_native():
            fast = _try_read_snapshot_fast(self.store_root, shard_id=shard_id)
            if fast is not None:
                return fast
            with self.session() as eng:
                return eng.query_shard(shard_id)
        return cmd_query(self.store_root, shard_id=shard_id)

    def query_sym(self, sym_id):
        if self._use_native():
            fast = _try_read_snapshot_fast(self.store_root, sym_id=sym_id)
            if fast is not None:
                return fast
            with self.session() as eng:
                return eng.query_sym(sym_id)
        return cmd_query(self.store_root, sym_id=sym_id)

    def compact(self):
        if self._use_native():
            with self.session() as eng:
                return eng.compact()
        res = cmd_snapshot_epoch(self.store_root)
        res["snapshot_bytes"] = 0
        res["wal_rotated"] = False
        return res

    def health(self):
        return cmd_health(self.store_root)


def main(argv=None):
    parser = build_parser()
    args = parser.parse_args(argv)
    if args.self_test:
        return run_self_test()
    if not args.cmd:
        print(json.dumps({"error": ERR_BAD_CLI, "name": ERROR_NAMES[ERR_BAD_CLI], "detail": "missing subcommand"}), file=sys.stderr)
        return ERR_BAD_CLI
    try:
        if args.cmd in ("health", "audit"):
            res = cmd_health(args.store)
            res["engine"] = "readonly_audit"
            print(json.dumps(res, sort_keys=True))
            if args.strict and not res["healthy"]:
                return ERR_TXLOG_REPLAY
            return ERR_OK

        native_eligible = (
            args.cmd in ("query", "patch", "snapshot", "compact", "replay")
            and not (args.cmd == "patch" and (args.shard_locks or args.edge_dsts))
        )
        elf_candidate = resolve_native_engine()
        fallback_reason = None
        if args.engine == "native":
            use_native = native_eligible
            if not native_eligible:
                raise StoreError(ERR_BAD_CLI, f"subcommand/options not supported on native engine: {args.cmd}")
        elif args.engine == "auto" and native_eligible:
            if os.path.isfile(elf_candidate):
                use_native = True
            else:
                use_native = False
                fallback_reason = f"native_engine_missing:{elf_candidate}"
        else:
            use_native = False
            if args.engine == "auto" and not native_eligible:
                fallback_reason = "multi_shard_or_edge_patch_python_only"

        if use_native:
            fast_res = None
            if args.cmd == "query":
                fast_res = _try_read_snapshot_fast(args.store, shard_id=args.shard_id, sym_id=args.sym_id)
            if fast_res is not None:
                res = fast_res
            else:
                with NativeShardEngine(args.store, elf_path=elf_candidate) as eng:
                    if args.cmd != "replay":
                        eng.replay(rebuild_refs=False)
                    if args.cmd == "query":
                        if args.sym_id is not None:
                            res = eng.query_sym(args.sym_id)
                        elif args.shard_id is not None:
                            res = eng.query_shard(args.shard_id)
                        else:
                            res = eng.query_root()
                    elif args.cmd == "patch":
                        res = eng.patch(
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
                            commit_mode=("global" if args.commit_mode == "global" or args.expected_root is not None else "shard_head"),
                        )
                    elif args.cmd == "snapshot":
                        res = eng.snapshot()
                    elif args.cmd == "compact":
                        res = eng.compact()
                    elif args.cmd == "replay":
                        res = eng.replay(rebuild_refs=args.rebuild_refs)
        else:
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
                    commit_mode=args.commit_mode,
                )
            elif args.cmd == "snapshot":
                res = cmd_snapshot_epoch(args.store)
            elif args.cmd == "compact":
                res = cmd_snapshot_epoch(args.store)
                res["snapshot_bytes"] = 0
                res["wal_rotated"] = False
            elif args.cmd == "replay":
                res = cmd_replay(args.store, rebuild_refs=args.rebuild_refs)
            else:
                raise StoreError(ERR_BAD_CLI, f"unknown subcommand: {args.cmd}")
            if isinstance(res, dict):
                if fallback_reason is not None:
                    res["engine"] = "python_fallback"
                    res["fallback_reason"] = fallback_reason
                else:
                    res.setdefault("engine", "python")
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
