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


# --- merged scripts/test-phase3-symbol-store.py (--selftest-phase3-symbol-store) ---
if '--selftest-phase3-symbol-store' in __import__('sys').argv[1:]:
    import sys as _sys
    _old_argv = _sys.argv[:]
    _sys.argv = [_old_argv[0]] + [a for a in _old_argv[1:] if a != '--selftest-phase3-symbol-store']
    _ns = {'__name__': '__main__', '__file__': 'scripts/gs-symbol-store.py'}
    try:
        exec(compile('#!/usr/bin/env python3\n"""Phase 3 verifier for std/symbol_store.gs (symbol-native Merkle-DAG store core).\n\nChecks:\n1. Zero duplicate function names across all std/*.gs and <=6 parameters per function.\n2. Deterministic compile into /tmp/gs_p3_*.elf using bootstrap/gs-seed.x86_64.elf (deleted in finally:).\n3. Static ELF64 hygiene: INTERP=0, DYN_SEC=0, NEEDED=0, DET=true.\n4. Isolated positive self-test under env={} (expected return value 0).\n5. External fail-closed negative tests (mutated main() in /tmp/ only).\n6. Simulated concurrent tx merge tests (100 and 1,000 parallel tx):\n   - Disjoint tx commutativity (identical Merkle root regardless of arrival order).\n   - Idempotent convergence (same symbol, same new hash).\n   - Conflict rejection (305 divergent, 304 stale CAS) with zero silent overwrites.\n"""\n\n# --- Unified runner subcommand dispatch (ARCH-1f consolidation) ---\ndef _gs_maybe_dispatch_embedded() -> None:\n    import base64 as _b64, sys as _sys\n    _EMBS = {\n        \'--txlog\': \'IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwoiIiJFbmQtdG8tZW5kIGNyYXNoL3JlcGxheSByZWNvdmVyeSB2ZXJpZmllciBmb3IgUGhhc2UgMyA2NC1zaGFyZCBNZXJrbGUtREFHIHN0b3JlLgoKRXhlcmNpc2VzOgoxLiBDb250ZW50LWFkZHJlc3NlZCBvYmplY3RzL3N5bS88aGg+LzxzaGEyNTY+LCBvYmplY3RzL3NoYXJkLzxoaD4vPHNoYTI1Nj4sCiAgIG9iamVjdHMvZGFnLzxoaD4vPHNoYTI1Nj4sIGFuZCB0eGxvZy9zaGFyZC08MDAuLjNmPi88c2VxPi08dHhfaGFzaD4udHggbGF5b3V0LgoyLiBNb25vdG9uaWMgdHhsb2cgcmVwbGF5IGFjcm9zcyBhbGwgNjQgc2hhcmRzIChzZXEgPT0gcHJldl9zZXEgKyAxKS4KMy4gU2ltdWxhdGVkIGNyYXNoIChyZWZzL21haW4gKyBEQUcgcm9vdCBsb3NzKSBhbmQgZnVsbCA2NC1zbG90IE1lcmtsZSByb290CiAgIHJlY29uc3RydWN0aW9uIHNvbGVseSBmcm9tIGltbXV0YWJsZSBzaGFyZCBvYmplY3RzIGFuZCBzaGFyZGVkIHR4bG9ncy4KNC4gRmFpbC1jbG9zZWQgbmVnYXRpdmUgY2FzZXM6CiAgIC0gVHJ1bmNhdGVkIHR4bG9nIHJlY29yZCAtPiAzMTMgKEVSUl9UWExPR19SRVBMQVkpCiAgIC0gQ29ycnVwdGVkIHR4bG9nIHJlY29yZCAvIGhhc2ggbWlzbWF0Y2ggLT4gMzEzIChFUlJfVFhMT0dfUkVQTEFZKQogICAtIE5vbi1tb25vdG9uaWMgc2VxdWVuY2UgZ2FwIC8gZHVwbGljYXRlIC0+IDMxMyAoRVJSX1RYTE9HX1JFUExBWSkKICAgLSBTdGFsZSBiYXNlX3Jvb3QgZHVyaW5nIHJlcGxheSAtPiAzMDQgKEVSUl9TVEFMRV9DQVMpCiAgIC0gT3V0LW9mLXJhbmdlIHNoYXJkX2lkIC0+IDMxMSAoRVJSX0JBRF9TSEFSRCkKICAgLSBNaXNzaW5nIG9yIHRhbXBlcmVkIHNoYXJkIG9iamVjdCAtPiAzMDYgLyAzMDIgZmFpbC1jbG9zZWQKNS4gQ3Jvc3MtY2hlY2sgYWdhaW5zdCBzdGQvc3ltYm9sX3N0b3JlLmdzIGNvbXBpbGVkIGludG8gL3RtcC8gdmlhCiAgIGJvb3RzdHJhcC9ncy1zZWVkLng4Nl82NC5lbGYgKHplcm8gLmVsZiBjb21taXR0ZWQgaW4gR2l0OyBjbGVhbmVkIHVwIGluIGZpbmFsbHk6KS4KIiIiCgppbXBvcnQgaGFzaGxpYgppbXBvcnQganNvbgppbXBvcnQgb3MKaW1wb3J0IHNodXRpbAppbXBvcnQgc3RydWN0CmltcG9ydCBzdWJwcm9jZXNzCmltcG9ydCB0ZW1wZmlsZQoKUkVQTyA9IG9zLnBhdGguYWJzcGF0aChvcy5wYXRoLmpvaW4ob3MucGF0aC5kaXJuYW1lKF9fZmlsZV9fKSwgIi4uIikpClNFRURfQ09NUElMRVIgPSBvcy5wYXRoLmpvaW4oUkVQTywgImJvb3RzdHJhcCIsICJncy1zZWVkLng4Nl82NC5lbGYiKQpNT0RfUEFUSCA9IG9zLnBhdGguam9pbihSRVBPLCAic3RkIiwgInN5bWJvbF9zdG9yZS5ncyIpCgpTSEFSRF9DT1VOVCA9IDY0CkhBU0hfTU9EID0gMjE0NzQ4MzY0NwpIQVNIX01VTCA9IDY1NTk5CkdFTkVTSVNfUk9PVCA9IDEKCkVSUl9PSyA9IDAKRVJSX0JBRF9IQVNIID0gMzAyCkVSUl9TVEFMRV9DQVMgPSAzMDQKRVJSX0RBTkdMSU5HX0VER0UgPSAzMDYKRVJSX0JBRF9TSEFSRCA9IDMxMQpFUlJfVFhMT0dfUkVQTEFZID0gMzEzCgoKZGVmIG5vcm1faGFzaCh4KToKICAgIHIgPSB4ICUgSEFTSF9NT0QKICAgIHJldHVybiByICsgSEFTSF9NT0QgaWYgciA8IDAgZWxzZSByCgoKZGVmIG1peF9zdGVwKGFjYywgdmFsKToKICAgIHJldHVybiBub3JtX2hhc2goKG5vcm1faGFzaChhY2MpICogSEFTSF9NVUwpICsgbm9ybV9oYXNoKHZhbCkgKyAxNykKCgpkZWYgaGFzaF9zeW1ib2woa2luZCwgbmFtZV9oYXNoLCBhcml0eSwgZWZmX21hc2ssIGJvZHlfaGFzaCk6CiAgICBoID0gMjE2NjEzNjI2CiAgICBmb3IgdiBpbiAoa2luZCwgbmFtZV9oYXNoLCBhcml0eSwgZWZmX21hc2ssIGJvZHlfaGFzaCk6CiAgICAgICAgaCA9IG1peF9zdGVwKGgsIHYpCiAgICByZXR1cm4gMSBpZiBoID09IDAgZWxzZSBoCgoKZGVmIGNvbWJpbmVfcGFpcihsZWZ0X2gsIHJpZ2h0X2gpOgogICAgYSA9IG5vcm1faGFzaChsZWZ0X2gpCiAgICBiID0gbm9ybV9oYXNoKHJpZ2h0X2gpCiAgICBsbywgaGkgPSAoYSwgYikgaWYgYSA8PSBiIGVsc2UgKGIsIGEpCiAgICBoID0gbWl4X3N0ZXAobWl4X3N0ZXAoOTExMzgyMzIzLCBsbyksIGhpKQogICAgcmV0dXJuIDEgaWYgaCA9PSAwIGVsc2UgaAoKCmRlZiBzeW1fc2hhcmRfaWQoc3ltX2lkKToKICAgIHJldHVybiAoKHN5bV9pZCAlIFNIQVJEX0NPVU5UKSArIFNIQVJEX0NPVU5UKSAlIFNIQVJEX0NPVU5UCgoKZGVmIHR4bG9nX2hhc2goc2hhcmRfaWQsIHNlcSwgdHhfaGFzaCwgbmV3X3Jvb3QpOgogICAgaCA9IDMzNDIxNDQ1OQogICAgZm9yIHYgaW4gKHNoYXJkX2lkLCBzZXEsIHR4X2hhc2gsIG5ld19yb290KToKICAgICAgICBoID0gbWl4X3N0ZXAoaCwgdikKICAgIHJldHVybiAxIGlmIGggPT0gMCBlbHNlIGgKCgpkZWYgY29tcHV0ZV9zaGFyZF9yb290KHN5bV9tYXApOgogICAgaWYgbm90IHN5bV9tYXA6CiAgICAgICAgcmV0dXJuIEdFTkVTSVNfUk9PVAogICAgaXRlbXMgPSBzb3J0ZWQoc3ltX21hcC52YWx1ZXMoKSkKICAgIGFjYyA9IGl0ZW1zWzBdCiAgICBmb3IgaCBpbiBpdGVtc1sxOl06CiAgICAgICAgYWNjID0gY29tYmluZV9wYWlyKGFjYywgaCkKICAgIHJldHVybiBhY2MKCgpkZWYgY29tcHV0ZV9nbG9iYWxfcm9vdChzaGFyZF9yb290cyk6CiAgICBsZXZlbCA9IFtzaGFyZF9yb290c1tpXSBmb3IgaSBpbiByYW5nZShTSEFSRF9DT1VOVCldCiAgICB3aGlsZSBsZW4obGV2ZWwpID4gMToKICAgICAgICBueHQgPSBbXQogICAgICAgIGZvciBpIGluIHJhbmdlKDAsIGxlbihsZXZlbCksIDIpOgogICAgICAgICAgICBueHQuYXBwZW5kKGNvbWJpbmVfcGFpcihsZXZlbFtpXSwgbGV2ZWxbaSArIDFdKSkKICAgICAgICBsZXZlbCA9IG54dAogICAgcmV0dXJuIGxldmVsWzBdCgoKZGVmIGNhbm9uaWNhbF9ieXRlcyhvYmopOgogICAgcmV0dXJuIGpzb24uZHVtcHMob2JqLCBzb3J0X2tleXM9VHJ1ZSwgc2VwYXJhdG9ycz0oIiwiLCAiOiIpKS5lbmNvZGUoInV0Zi04IikKCgpkZWYgd3JpdGVfY2FzX29iamVjdChzdG9yZV9yb290LCBraW5kLCBvYmopOgogICAgcmF3ID0gY2Fub25pY2FsX2J5dGVzKG9iaikKICAgIGRpZ2VzdCA9IGhhc2hsaWIuc2hhMjU2KHJhdykuaGV4ZGlnZXN0KCkKICAgIG9ial9kaXIgPSBvcy5wYXRoLmpvaW4oc3RvcmVfcm9vdCwgIm9iamVjdHMiLCBraW5kLCBkaWdlc3RbOjJdKQogICAgb3MubWFrZWRpcnMob2JqX2RpciwgZXhpc3Rfb2s9VHJ1ZSkKICAgIG9ial9wYXRoID0gb3MucGF0aC5qb2luKG9ial9kaXIsIGRpZ2VzdCkKICAgIHRtcF9wYXRoID0gZiJ7b2JqX3BhdGh9LnRtcC57b3MuZ2V0cGlkKCl9IgogICAgd2l0aCBvcGVuKHRtcF9wYXRoLCAid2IiKSBhcyBmOgogICAgICAgIGYud3JpdGUocmF3KQogICAgICAgIGYuZmx1c2goKQogICAgICAgIG9zLmZzeW5jKGYuZmlsZW5vKCkpCiAgICBvcy5yZXBsYWNlKHRtcF9wYXRoLCBvYmpfcGF0aCkKICAgIHJldHVybiBkaWdlc3QKCgpkZWYgcmVhZF9jYXNfb2JqZWN0KHN0b3JlX3Jvb3QsIGtpbmQsIGRpZ2VzdCk6CiAgICBpZiBub3QgaXNpbnN0YW5jZShkaWdlc3QsIHN0cikgb3IgbGVuKGRpZ2VzdCkgIT0gNjQ6CiAgICAgICAgcmV0dXJuIE5vbmUsIEVSUl9CQURfSEFTSAogICAgb2JqX3BhdGggPSBvcy5wYXRoLmpvaW4oc3RvcmVfcm9vdCwgIm9iamVjdHMiLCBraW5kLCBkaWdlc3RbOjJdLCBkaWdlc3QpCiAgICBpZiBub3Qgb3MucGF0aC5pc2ZpbGUob2JqX3BhdGgpOgogICAgICAgIHJldHVybiBOb25lLCBFUlJfREFOR0xJTkdfRURHRQogICAgd2l0aCBvcGVuKG9ial9wYXRoLCAicmIiKSBhcyBmOgogICAgICAgIHJhdyA9IGYucmVhZCgpCiAgICBpZiBoYXNobGliLnNoYTI1NihyYXcpLmhleGRpZ2VzdCgpICE9IGRpZ2VzdDoKICAgICAgICByZXR1cm4gTm9uZSwgRVJSX0JBRF9IQVNICiAgICB0cnk6CiAgICAgICAgcmV0dXJuIGpzb24ubG9hZHMocmF3LmRlY29kZSgidXRmLTgiKSksIEVSUl9PSwogICAgZXhjZXB0IChVbmljb2RlRGVjb2RlRXJyb3IsIGpzb24uSlNPTkRlY29kZUVycm9yKToKICAgICAgICByZXR1cm4gTm9uZSwgRVJSX0JBRF9IQVNICgoKZGVmIHdyaXRlX3R4bG9nX3JlY29yZChzdG9yZV9yb290LCByZWMpOgogICAgc2hhcmRfaWQgPSByZWNbInNoYXJkX2lkIl0KICAgIHNoYXJkX2RpciA9IG9zLnBhdGguam9pbihzdG9yZV9yb290LCAidHhsb2ciLCBmInNoYXJkLXtzaGFyZF9pZDowMnh9IikKICAgIG9zLm1ha2VkaXJzKHNoYXJkX2RpciwgZXhpc3Rfb2s9VHJ1ZSkKICAgIGZuYW1lID0gZiJ7cmVjWydzZXEnXTowOGR9LXtyZWNbJ3R4X2hhc2gnXTowOHh9LnR4IgogICAgZnBhdGggPSBvcy5wYXRoLmpvaW4oc2hhcmRfZGlyLCBmbmFtZSkKICAgIHdpdGggb3BlbihmcGF0aCwgIndiIikgYXMgZjoKICAgICAgICBmLndyaXRlKGNhbm9uaWNhbF9ieXRlcyhyZWMpICsgYiJcbiIpCiAgICAgICAgZi5mbHVzaCgpCiAgICAgICAgb3MuZnN5bmMoZi5maWxlbm8oKSkKICAgIHJldHVybiBmcGF0aAoKCmRlZiByZXBsYXlfYW5kX3JlY29uc3RydWN0KHN0b3JlX3Jvb3QpOgogICAgIiIiUmVwbGF5IGFsbCA2NCBzaGFyZCB0eGxvZ3MgbW9ub3RvbmljYWxseSBhbmQgcmVjb25zdHJ1Y3QgZnVsbCA2NC1zbG90IE1lcmtsZSByb290LiIiIgogICAgcmVjb25zdHJ1Y3RlZF9zaGFyZF9yb290cyA9IFtHRU5FU0lTX1JPT1RdICogU0hBUkRfQ09VTlQKICAgIHJlY29uc3RydWN0ZWRfc2hhcmRfc2VxcyA9IFswXSAqIFNIQVJEX0NPVU5UCiAgICByZXBsYXllZF9yZWNvcmRzID0gMAoKICAgIGZvciBzaGFyZF9pZCBpbiByYW5nZShTSEFSRF9DT1VOVCk6CiAgICAgICAgc2hhcmRfZGlyID0gb3MucGF0aC5qb2luKHN0b3JlX3Jvb3QsICJ0eGxvZyIsIGYic2hhcmQte3NoYXJkX2lkOjAyeH0iKQogICAgICAgIGlmIG5vdCBvcy5wYXRoLmlzZGlyKHNoYXJkX2Rpcik6CiAgICAgICAgICAgIGNvbnRpbnVlCiAgICAgICAgdHhfZmlsZXMgPSBzb3J0ZWQoZiBmb3IgZiBpbiBvcy5saXN0ZGlyKHNoYXJkX2RpcikgaWYgZi5lbmRzd2l0aCgiLnR4IikpCiAgICAgICAgcHJldl9zZXEgPSAwCiAgICAgICAgcHJldl9yb290ID0gR0VORVNJU19ST09UCgogICAgICAgIGZvciBmbmFtZSBpbiB0eF9maWxlczoKICAgICAgICAgICAgZnBhdGggPSBvcy5wYXRoLmpvaW4oc2hhcmRfZGlyLCBmbmFtZSkKICAgICAgICAgICAgd2l0aCBvcGVuKGZwYXRoLCAicmIiKSBhcyBmOgogICAgICAgICAgICAgICAgcmF3ID0gZi5yZWFkKCkKICAgICAgICAgICAgaWYgbm90IHJhdyBvciBub3QgcmF3LmVuZHN3aXRoKGIiXG4iKToKICAgICAgICAgICAgICAgIHJldHVybiBFUlJfVFhMT0dfUkVQTEFZLCBOb25lLCByZXBsYXllZF9yZWNvcmRzLCBmInRydW5jYXRlZDp7Zm5hbWV9IgogICAgICAgICAgICB0cnk6CiAgICAgICAgICAgICAgICByZWMgPSBqc29uLmxvYWRzKHJhdy5kZWNvZGUoInV0Zi04IikpCiAgICAgICAgICAgIGV4Y2VwdCAoVW5pY29kZURlY29kZUVycm9yLCBqc29uLkpTT05EZWNvZGVFcnJvcik6CiAgICAgICAgICAgICAgICByZXR1cm4gRVJSX1RYTE9HX1JFUExBWSwgTm9uZSwgcmVwbGF5ZWRfcmVjb3JkcywgZiJjb3JydXB0X2pzb246e2ZuYW1lfSIKCiAgICAgICAgICAgIHJlcXVpcmVkID0gKAogICAgICAgICAgICAgICAgInNoYXJkX2lkIiwKICAgICAgICAgICAgICAgICJzZXEiLAogICAgICAgICAgICAgICAgInByZXZfc2VxIiwKICAgICAgICAgICAgICAgICJ0eF9oYXNoIiwKICAgICAgICAgICAgICAgICJiYXNlX3Jvb3QiLAogICAgICAgICAgICAgICAgIm5ld19yb290IiwKICAgICAgICAgICAgICAgICJyZWNvcmRfaGFzaCIsCiAgICAgICAgICAgICAgICAic2hhcmRfb2JqIiwKICAgICAgICAgICAgKQogICAgICAgICAgICBpZiBub3QgYWxsKGsgaW4gcmVjIGZvciBrIGluIHJlcXVpcmVkKToKICAgICAgICAgICAgICAgIHJldHVybiBFUlJfVFhMT0dfUkVQTEFZLCBOb25lLCByZXBsYXllZF9yZWNvcmRzLCBmIm1pc3NpbmdfZmllbGRzOntmbmFtZX0iCgogICAgICAgICAgICByZWNfc2hhcmQgPSByZWNbInNoYXJkX2lkIl0KICAgICAgICAgICAgaWYgbm90IGlzaW5zdGFuY2UocmVjX3NoYXJkLCBpbnQpIG9yIHJlY19zaGFyZCA8IDAgb3IgcmVjX3NoYXJkID49IFNIQVJEX0NPVU5UOgogICAgICAgICAgICAgICAgcmV0dXJuIEVSUl9CQURfU0hBUkQsIE5vbmUsIHJlcGxheWVkX3JlY29yZHMsIGYiYmFkX3NoYXJkOntmbmFtZX0iCiAgICAgICAgICAgIGlmIHJlY19zaGFyZCAhPSBzaGFyZF9pZDoKICAgICAgICAgICAgICAgIHJldHVybiBFUlJfQkFEX1NIQVJELCBOb25lLCByZXBsYXllZF9yZWNvcmRzLCBmInNoYXJkX21pc21hdGNoOntmbmFtZX0iCgogICAgICAgICAgICBzZXEgPSByZWNbInNlcSJdCiAgICAgICAgICAgIHJlY19wcmV2X3NlcSA9IHJlY1sicHJldl9zZXEiXQogICAgICAgICAgICB0eF9oID0gcmVjWyJ0eF9oYXNoIl0KICAgICAgICAgICAgYmFzZV9yID0gcmVjWyJiYXNlX3Jvb3QiXQogICAgICAgICAgICBuZXdfciA9IHJlY1sibmV3X3Jvb3QiXQogICAgICAgICAgICByZWNfaCA9IHJlY1sicmVjb3JkX2hhc2giXQoKICAgICAgICAgICAgaWYgYW55KG5vdCBpc2luc3RhbmNlKHYsIGludCkgb3IgdiA8PSAwIG9yIHYgPj0gSEFTSF9NT0QgZm9yIHYgaW4gKHR4X2gsIGJhc2VfciwgbmV3X3IsIHJlY19oKSk6CiAgICAgICAgICAgICAgICByZXR1cm4gRVJSX0JBRF9IQVNILCBOb25lLCByZXBsYXllZF9yZWNvcmRzLCBmImJhZF9oYXNoOntmbmFtZX0iCgogICAgICAgICAgICBpZiByZWNfcHJldl9zZXEgIT0gcHJldl9zZXEgb3Igc2VxICE9IHByZXZfc2VxICsgMToKICAgICAgICAgICAgICAgIHJldHVybiBFUlJfVFhMT0dfUkVQTEFZLCBOb25lLCByZXBsYXllZF9yZWNvcmRzLCBmIm5vbl9tb25vdG9uaWM6e2ZuYW1lfSIKCiAgICAgICAgICAgIGV4cGVjdGVkX2ggPSB0eGxvZ19oYXNoKHJlY19zaGFyZCwgc2VxLCB0eF9oLCBuZXdfcikKICAgICAgICAgICAgaWYgcmVjX2ggIT0gZXhwZWN0ZWRfaDoKICAgICAgICAgICAgICAgIHJldHVybiBFUlJfVFhMT0dfUkVQTEFZLCBOb25lLCByZXBsYXllZF9yZWNvcmRzLCBmInJlY29yZF9oYXNoX21pc21hdGNoOntmbmFtZX0iCgogICAgICAgICAgICBpZiBiYXNlX3IgIT0gcHJldl9yb290OgogICAgICAgICAgICAgICAgcmV0dXJuIEVSUl9TVEFMRV9DQVMsIE5vbmUsIHJlcGxheWVkX3JlY29yZHMsIGYic3RhbGVfcm9vdDp7Zm5hbWV9IgoKICAgICAgICAgICAgc2hhcmRfb2JqLCBvYmpfZXJyID0gcmVhZF9jYXNfb2JqZWN0KHN0b3JlX3Jvb3QsICJzaGFyZCIsIHJlY1sic2hhcmRfb2JqIl0pCiAgICAgICAgICAgIGlmIG9ial9lcnIgIT0gRVJSX09LOgogICAgICAgICAgICAgICAgcmV0dXJuIG9ial9lcnIsIE5vbmUsIHJlcGxheWVkX3JlY29yZHMsIGYic2hhcmRfb2JqX2Vycjp7Zm5hbWV9IgoKICAgICAgICAgICAgaWYgc2hhcmRfb2JqLmdldCgic2hhcmRfaWQiKSAhPSBzaGFyZF9pZDoKICAgICAgICAgICAgICAgIHJldHVybiBFUlJfQkFEX1NIQVJELCBOb25lLCByZXBsYXllZF9yZWNvcmRzLCBmInNoYXJkX29ial9pZDp7Zm5hbWV9IgoKICAgICAgICAgICAgcmVjb21wdXRlZCA9IGNvbXB1dGVfc2hhcmRfcm9vdChzaGFyZF9vYmouZ2V0KCJzeW1ib2xzIiwge30pKQogICAgICAgICAgICBpZiByZWNvbXB1dGVkICE9IG5ld19yIG9yIHNoYXJkX29iai5nZXQoIm1lcmtsZV9oYXNoIikgIT0gbmV3X3I6CiAgICAgICAgICAgICAgICByZXR1cm4gRVJSX1RYTE9HX1JFUExBWSwgTm9uZSwgcmVwbGF5ZWRfcmVjb3JkcywgZiJzaGFyZF9yb290X21pc21hdGNoOntmbmFtZX0iCgogICAgICAgICAgICBwcmV2X3NlcSA9IHNlcQogICAgICAgICAgICBwcmV2X3Jvb3QgPSBuZXdfcgogICAgICAgICAgICByZXBsYXllZF9yZWNvcmRzICs9IDEKCiAgICAgICAgcmVjb25zdHJ1Y3RlZF9zaGFyZF9yb290c1tzaGFyZF9pZF0gPSBwcmV2X3Jvb3QKICAgICAgICByZWNvbnN0cnVjdGVkX3NoYXJkX3NlcXNbc2hhcmRfaWRdID0gcHJldl9zZXEKCiAgICBnbG9iYWxfcm9vdCA9IGNvbXB1dGVfZ2xvYmFsX3Jvb3QocmVjb25zdHJ1Y3RlZF9zaGFyZF9yb290cykKICAgIHJldHVybiBFUlJfT0ssIHsKICAgICAgICAiZ2xvYmFsX3Jvb3QiOiBnbG9iYWxfcm9vdCwKICAgICAgICAic2hhcmRfcm9vdHMiOiByZWNvbnN0cnVjdGVkX3NoYXJkX3Jvb3RzLAogICAgICAgICJzaGFyZF9zZXFzIjogcmVjb25zdHJ1Y3RlZF9zaGFyZF9zZXFzLAogICAgfSwgcmVwbGF5ZWRfcmVjb3JkcywgIm9rIgoKCmRlZiBidWlsZF9maXh0dXJlX3N0b3JlKHN0b3JlX3Jvb3QpOgogICAgIiIiUG9wdWxhdGUgYWxsIDY0IHNoYXJkcyBwbHVzIG11bHRpLXN0ZXAgdXBkYXRlcyBvbiBzZWxlY3RlZCBzaGFyZHMuIiIiCiAgICBmb3Igc3ViIGluICgib2JqZWN0cy9zeW0iLCAib2JqZWN0cy9zaGFyZCIsICJvYmplY3RzL2RhZyIsICJ0eGxvZyIsICJyZWZzIiwgImxvY2tzIik6CiAgICAgICAgb3MubWFrZWRpcnMob3MucGF0aC5qb2luKHN0b3JlX3Jvb3QsIHN1YiksIGV4aXN0X29rPVRydWUpCiAgICB3aXRoIG9wZW4ob3MucGF0aC5qb2luKHN0b3JlX3Jvb3QsICJsb2NrcyIsICJjYXMubG9jayIpLCAiYWIiKToKICAgICAgICBwYXNzCgogICAgc2hhcmRfc3ltcyA9IFt7fSBmb3IgXyBpbiByYW5nZShTSEFSRF9DT1VOVCldCiAgICBzaGFyZF9yb290cyA9IFtHRU5FU0lTX1JPT1RdICogU0hBUkRfQ09VTlQKICAgIHNoYXJkX3NlcXMgPSBbMF0gKiBTSEFSRF9DT1VOVAogICAgdG90YWxfdHggPSAwCgogICAgIyBSb3VuZCAxOiBvbmUgc3ltYm9sIGluIGV2ZXJ5IHNoYXJkIDAuLjYzCiAgICAjIFJvdW5kIDI6IHNlY29uZCBzeW1ib2wgaW4gZXZlcnkgZXZlbiBzaGFyZCAodGVzdHMgbW9ub3RvbmljIHNlcSAxIC0+IDIpCiAgICAjIFJvdW5kIDM6IHVwZGF0ZSBleGlzdGluZyBzeW1ib2wgaW4gc2hhcmRzIGRpdmlzaWJsZSBieSA0IChzZXEgMiAtPiAzKQogICAgcGxhbiA9IFtdCiAgICBmb3IgcyBpbiByYW5nZShTSEFSRF9DT1VOVCk6CiAgICAgICAgcGxhbi5hcHBlbmQoKHMsIGYic3ltX3tzfSIsIDEwMDAgKyBzKSkKICAgIGZvciBzIGluIHJhbmdlKDAsIFNIQVJEX0NPVU5ULCAyKToKICAgICAgICBwbGFuLmFwcGVuZCgocywgZiJzeW1fe3N9X2IiLCAyMDAwICsgcykpCiAgICBmb3IgcyBpbiByYW5nZSgwLCBTSEFSRF9DT1VOVCwgNCk6CiAgICAgICAgcGxhbi5hcHBlbmQoKHMsIGYic3ltX3tzfSIsIDMwMDAgKyBzKSkKCiAgICBzYW1wbGVfdHhfcmVjb3JkID0gTm9uZQogICAgZm9yIHNoYXJkX2lkLCBzeW1fbmFtZSwgYm9keV9zZWVkIGluIHBsYW46CiAgICAgICAgYXNzZXJ0IHN5bV9zaGFyZF9pZChzaGFyZF9pZCkgPT0gc2hhcmRfaWQKICAgICAgICBzeW1faCA9IGhhc2hfc3ltYm9sKDEsIGJvZHlfc2VlZCArIDE3LCAyLCAxLCBib2R5X3NlZWQgKiAzICsgNSkKICAgICAgICB3cml0ZV9jYXNfb2JqZWN0KHN0b3JlX3Jvb3QsICJzeW0iLCB7CiAgICAgICAgICAgICJzeW1fbmFtZSI6IHN5bV9uYW1lLAogICAgICAgICAgICAic2hhcmRfaWQiOiBzaGFyZF9pZCwKICAgICAgICAgICAgInN5bV9oYXNoIjogc3ltX2gsCiAgICAgICAgICAgICJraW5kIjogMSwKICAgICAgICAgICAgImFyaXR5IjogMiwKICAgICAgICAgICAgImVmZl9tYXNrIjogMSwKICAgICAgICB9KQogICAgICAgIHByZXZfcm9vdCA9IHNoYXJkX3Jvb3RzW3NoYXJkX2lkXQogICAgICAgIHByZXZfc2VxID0gc2hhcmRfc2Vxc1tzaGFyZF9pZF0KICAgICAgICBuZXdfc2VxID0gcHJldl9zZXEgKyAxCiAgICAgICAgc2hhcmRfc3ltc1tzaGFyZF9pZF1bc3ltX25hbWVdID0gc3ltX2gKICAgICAgICBuZXdfcm9vdCA9IGNvbXB1dGVfc2hhcmRfcm9vdChzaGFyZF9zeW1zW3NoYXJkX2lkXSkKICAgICAgICBzaGFyZF9kaWdlc3QgPSB3cml0ZV9jYXNfb2JqZWN0KHN0b3JlX3Jvb3QsICJzaGFyZCIsIHsKICAgICAgICAgICAgInNoYXJkX2lkIjogc2hhcmRfaWQsCiAgICAgICAgICAgICJzZXEiOiBuZXdfc2VxLAogICAgICAgICAgICAibWVya2xlX2hhc2giOiBuZXdfcm9vdCwKICAgICAgICAgICAgInN5bWJvbHMiOiBkaWN0KHNoYXJkX3N5bXNbc2hhcmRfaWRdKSwKICAgICAgICB9KQogICAgICAgIHJlY19oID0gdHhsb2dfaGFzaChzaGFyZF9pZCwgbmV3X3NlcSwgc3ltX2gsIG5ld19yb290KQogICAgICAgIHJlYyA9IHsKICAgICAgICAgICAgInNoYXJkX2lkIjogc2hhcmRfaWQsCiAgICAgICAgICAgICJzZXEiOiBuZXdfc2VxLAogICAgICAgICAgICAicHJldl9zZXEiOiBwcmV2X3NlcSwKICAgICAgICAgICAgInR4X2hhc2giOiBzeW1faCwKICAgICAgICAgICAgImJhc2Vfcm9vdCI6IHByZXZfcm9vdCwKICAgICAgICAgICAgIm5ld19yb290IjogbmV3X3Jvb3QsCiAgICAgICAgICAgICJyZWNvcmRfaGFzaCI6IHJlY19oLAogICAgICAgICAgICAic2hhcmRfb2JqIjogc2hhcmRfZGlnZXN0LAogICAgICAgIH0KICAgICAgICB3cml0ZV90eGxvZ19yZWNvcmQoc3RvcmVfcm9vdCwgcmVjKQogICAgICAgIHNoYXJkX3Jvb3RzW3NoYXJkX2lkXSA9IG5ld19yb290CiAgICAgICAgc2hhcmRfc2Vxc1tzaGFyZF9pZF0gPSBuZXdfc2VxCiAgICAgICAgdG90YWxfdHggKz0gMQogICAgICAgIGlmIHNoYXJkX2lkID09IDAgYW5kIG5ld19zZXEgPT0gMjoKICAgICAgICAgICAgc2FtcGxlX3R4X3JlY29yZCA9IGRpY3QocmVjKQoKICAgIGdsb2JhbF9yb290ID0gY29tcHV0ZV9nbG9iYWxfcm9vdChzaGFyZF9yb290cykKICAgIGRhZ19kaWdlc3QgPSB3cml0ZV9jYXNfb2JqZWN0KHN0b3JlX3Jvb3QsICJkYWciLCB7CiAgICAgICAgImdsb2JhbF9yb290IjogZ2xvYmFsX3Jvb3QsCiAgICAgICAgInNoYXJkcyI6IGxpc3Qoc2hhcmRfcm9vdHMpLAogICAgfSkKICAgIHdpdGggb3Blbihvcy5wYXRoLmpvaW4oc3RvcmVfcm9vdCwgInJlZnMiLCAibWFpbiIpLCAidyIsIGVuY29kaW5nPSJ1dGYtOCIpIGFzIGY6CiAgICAgICAgZi53cml0ZShkYWdfZGlnZXN0ICsgIlxuIikKCiAgICByZXR1cm4gewogICAgICAgICJnbG9iYWxfcm9vdCI6IGdsb2JhbF9yb290LAogICAgICAgICJkYWdfZGlnZXN0IjogZGFnX2RpZ2VzdCwKICAgICAgICAic2hhcmRfcm9vdHMiOiBzaGFyZF9yb290cywKICAgICAgICAic2hhcmRfc2VxcyI6IHNoYXJkX3NlcXMsCiAgICAgICAgInRvdGFsX3R4IjogdG90YWxfdHgsCiAgICAgICAgInNhbXBsZV90eCI6IHNhbXBsZV90eF9yZWNvcmQsCiAgICB9CgoKZGVmIGRldF9jb21waWxlX2FuZF9ldmFsKHNyY190ZXh0LCB0bXBfZGlyLCB0YWcpOgogICAgdF9ncyA9IG9zLnBhdGguam9pbih0bXBfZGlyLCBmImdzX3AzX3JlY197dGFnfS5ncyIpCiAgICB0X2VsZiA9IG9zLnBhdGguam9pbih0bXBfZGlyLCBmImdzX3AzX3JlY197dGFnfS5lbGYiKQogICAgd2l0aCBvcGVuKHRfZ3MsICJ3IiwgZW5jb2Rpbmc9InV0Zi04IikgYXMgZjoKICAgICAgICBmLndyaXRlKHNyY190ZXh0KQogICAgciA9IHN1YnByb2Nlc3MucnVuKAogICAgICAgIFtTRUVEX0NPTVBJTEVSLCAiLS1kZXQtY29tcGlsZSIsIHRfZ3MsIHRfZWxmLCAiLS1uby1pc29sYXRlIiwgIi0tcmVnaW9ucyIsICIwIiwgIi0tc2NhbGFycyIsICIwIl0sCiAgICAgICAgY3dkPVJFUE8sCiAgICAgICAgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwKICAgICAgICB0ZXh0PVRydWUsCiAgICAgICAgdGltZW91dD0zMCwKICAgICkKICAgIGlmIHIucmV0dXJuY29kZSAhPSAwOgogICAgICAgIHJhaXNlIEFzc2VydGlvbkVycm9yKGYiQ29tcGlsZSBmYWlsZWQgKHt0YWd9KToge3Iuc3Rkb3V0fSB7ci5zdGRlcnJ9IikKICAgIHJ1biA9IHN1YnByb2Nlc3MucnVuKFt0X2VsZl0sIGlucHV0PXN0cnVjdC5wYWNrKCI8cSIsIDApLCBlbnY9e30sIGNhcHR1cmVfb3V0cHV0PVRydWUsIHRpbWVvdXQ9MTApCiAgICBpZiBydW4ucmV0dXJuY29kZSAhPSAwIG9yIGxlbihydW4uc3Rkb3V0KSAhPSA4OgogICAgICAgIHJhaXNlIEFzc2VydGlvbkVycm9yKGYiRXhlY3V0aW9uIGZhaWxlZCAoe3RhZ30pOiByYz17cnVuLnJldHVybmNvZGV9IGxlbj17bGVuKHJ1bi5zdGRvdXQpfSIpCiAgICByZXR1cm4gc3RydWN0LnVucGFjaygiPHEiLCBydW4uc3Rkb3V0KVswXQoKCmRlZiB2ZXJpZnlfcHVyZV9nc19wYXJpdHkoc2FtcGxlX3R4LCB0bXBfZGlyKToKICAgIHdpdGggb3BlbihNT0RfUEFUSCwgInIiLCBlbmNvZGluZz0idXRmLTgiKSBhcyBmOgogICAgICAgIHNyY190ZXh0ID0gZi5yZWFkKCkKICAgIGFuY2hvciA9ICJmbiBtYWluKHg6aW50KSAtPiBpbnQgPSBzeW1zdG9yZV9zZWxmdGVzdCh4KTsiCiAgICBpZiBhbmNob3Igbm90IGluIHNyY190ZXh0OgogICAgICAgIHJhaXNlIEFzc2VydGlvbkVycm9yKCJBbmNob3IgbWFpbigpIG5vdCBmb3VuZCBpbiBzdGQvc3ltYm9sX3N0b3JlLmdzIikKCiAgICBzID0gc2FtcGxlX3R4CiAgICBjYXNlcyA9IFsKICAgICAgICAoInR4bG9nX2hhc2giLCBmImZuIG1haW4oeDppbnQpIC0+IGludCA9IHN5bXN0b3JlX3R4bG9nX2hhc2goe3NbJ3NoYXJkX2lkJ119ICsgKHggJiAwKSwge3NbJ3NlcSddfSwge3NbJ3R4X2hhc2gnXX0sIHtzWyduZXdfcm9vdCddfSk7Iiwgc1sicmVjb3JkX2hhc2giXSksCiAgICAgICAgKCJ2YWxpZGF0ZV9vayIsIGYiZm4gbWFpbih4OmludCkgLT4gaW50ID0gc3ltc3RvcmVfdmFsaWRhdGVfdHhsb2dfcmVjb3JkKHtzWydzaGFyZF9pZCddfSArICh4ICYgMCksIHtzWydzZXEnXX0sIHtzWydwcmV2X3NlcSddfSwge3NbJ3R4X2hhc2gnXX0sIHtzWydiYXNlX3Jvb3QnXX0sIHtzWyduZXdfcm9vdCddfSk7IiwgRVJSX09LKSwKICAgICAgICAoInZhbGlkYXRlX2dhcF8zMTMiLCBmImZuIG1haW4oeDppbnQpIC0+IGludCA9IHN5bXN0b3JlX3ZhbGlkYXRlX3R4bG9nX3JlY29yZCh7c1snc2hhcmRfaWQnXX0gKyAoeCAmIDApLCB7c1snc2VxJ10gKyAxfSwge3NbJ3ByZXZfc2VxJ119LCB7c1sndHhfaGFzaCddfSwge3NbJ2Jhc2Vfcm9vdCddfSwge3NbJ25ld19yb290J119KTsiLCBFUlJfVFhMT0dfUkVQTEFZKSwKICAgICAgICAoInZhbGlkYXRlX3NoYXJkXzMxMSIsIGYiZm4gbWFpbih4OmludCkgLT4gaW50ID0gc3ltc3RvcmVfdmFsaWRhdGVfdHhsb2dfcmVjb3JkKDY0ICsgKHggJiAwKSwge3NbJ3NlcSddfSwge3NbJ3ByZXZfc2VxJ119LCB7c1sndHhfaGFzaCddfSwge3NbJ2Jhc2Vfcm9vdCddfSwge3NbJ25ld19yb290J119KTsiLCBFUlJfQkFEX1NIQVJEKSwKICAgICAgICAoInJlcGxheV9vayIsIGYiZm4gbWFpbih4OmludCkgLT4gaW50ID0gc3ltc3RvcmVfcmVwbGF5X3N0ZXBfb2soe3NbJ3ByZXZfc2VxJ119ICsgKHggJiAwKSwge3NbJ3NlcSddfSwge3NbJ2Jhc2Vfcm9vdCddfSwge3NbJ2Jhc2Vfcm9vdCddfSk7IiwgRVJSX09LKSwKICAgICAgICAoInJlcGxheV9zZXFfMzEzIiwgZiJmbiBtYWluKHg6aW50KSAtPiBpbnQgPSBzeW1zdG9yZV9yZXBsYXlfc3RlcF9vayh7c1snc2VxJ119ICsgKHggJiAwKSwge3NbJ3NlcSddfSwge3NbJ2Jhc2Vfcm9vdCddfSwge3NbJ2Jhc2Vfcm9vdCddfSk7IiwgRVJSX1RYTE9HX1JFUExBWSksCiAgICAgICAgKCJyZXBsYXlfc3RhbGVfMzA0IiwgZiJmbiBtYWluKHg6aW50KSAtPiBpbnQgPSBzeW1zdG9yZV9yZXBsYXlfc3RlcF9vayh7c1sncHJldl9zZXEnXX0gKyAoeCAmIDApLCB7c1snc2VxJ119LCB7c1snYmFzZV9yb290J119LCB7c1snbmV3X3Jvb3QnXX0pOyIsIEVSUl9TVEFMRV9DQVMpLAogICAgXQogICAgb3V0ID0ge30KICAgIGZvciBuYW1lLCByZXBsLCBleHBlY3RlZCBpbiBjYXNlczoKICAgICAgICBnb3QgPSBkZXRfY29tcGlsZV9hbmRfZXZhbChzcmNfdGV4dC5yZXBsYWNlKGFuY2hvciwgcmVwbCwgMSksIHRtcF9kaXIsIG5hbWUpCiAgICAgICAgaWYgZ290ICE9IGV4cGVjdGVkOgogICAgICAgICAgICByYWlzZSBBc3NlcnRpb25FcnJvcihmIkdTIHBhcml0eSBtaXNtYXRjaCBmb3Ige25hbWV9OiBleHBlY3RlZCB7ZXhwZWN0ZWR9LCBnb3Qge2dvdH0iKQogICAgICAgIG91dFtuYW1lXSA9IGdvdAogICAgcmV0dXJuIG91dAoKCmRlZiBjb3B5X3N0b3JlKHNyYywgZHN0KToKICAgIHNodXRpbC5jb3B5dHJlZShzcmMsIGRzdCkKCgpkZWYgZmlyc3RfdHhfZmlsZShzdG9yZV9yb290LCBzaGFyZF9pZCk6CiAgICBzZGlyID0gb3MucGF0aC5qb2luKHN0b3JlX3Jvb3QsICJ0eGxvZyIsIGYic2hhcmQte3NoYXJkX2lkOjAyeH0iKQogICAgcmV0dXJuIG9zLnBhdGguam9pbihzZGlyLCBzb3J0ZWQoZiBmb3IgZiBpbiBvcy5saXN0ZGlyKHNkaXIpIGlmIGYuZW5kc3dpdGgoIi50eCIpKVswXSkKCgpkZWYgbWFpbigpOgogICAgdG1wX3Jvb3QgPSB0ZW1wZmlsZS5ta2R0ZW1wKHByZWZpeD0iZ3NfcDNfdHhsb2dfcmVjb3ZlcnlfIikKICAgIHRyeToKICAgICAgICBiYXNlX3N0b3JlID0gb3MucGF0aC5qb2luKHRtcF9yb290LCAiYmFzZV9zdG9yZSIpCiAgICAgICAgbWV0YSA9IGJ1aWxkX2ZpeHR1cmVfc3RvcmUoYmFzZV9zdG9yZSkKCiAgICAgICAgIyAxLiBQdXJlLUdTIGNvbnRyYWN0IHBhcml0eSBjaGVjawogICAgICAgIGdzX3Bhcml0eSA9IHZlcmlmeV9wdXJlX2dzX3Bhcml0eShtZXRhWyJzYW1wbGVfdHgiXSwgdG1wX3Jvb3QpCgogICAgICAgICMgMi4gUG9zaXRpdmUgY3Jhc2ggcmVjb3ZlcnkgdGVzdDogcmVtb3ZlIHJlZnMvbWFpbiArIG9iamVjdHMvZGFnCiAgICAgICAgY3Jhc2hfc3RvcmUgPSBvcy5wYXRoLmpvaW4odG1wX3Jvb3QsICJjcmFzaF9zdG9yZSIpCiAgICAgICAgY29weV9zdG9yZShiYXNlX3N0b3JlLCBjcmFzaF9zdG9yZSkKICAgICAgICBvcy5yZW1vdmUob3MucGF0aC5qb2luKGNyYXNoX3N0b3JlLCAicmVmcyIsICJtYWluIikpCiAgICAgICAgc2h1dGlsLnJtdHJlZShvcy5wYXRoLmpvaW4oY3Jhc2hfc3RvcmUsICJvYmplY3RzIiwgImRhZyIpKQoKICAgICAgICByYywgcmVjX3N0YXRlLCBjb3VudCwgcmVhc29uID0gcmVwbGF5X2FuZF9yZWNvbnN0cnVjdChjcmFzaF9zdG9yZSkKICAgICAgICBhc3NlcnQgcmMgPT0gRVJSX09LLCBmIkV4cGVjdGVkIE9LIG9uIGNsZWFuIGNyYXNoIHJlcGxheSwgZ290IHtyY30gKHtyZWFzb259KSIKICAgICAgICBhc3NlcnQgY291bnQgPT0gbWV0YVsidG90YWxfdHgiXSwgZiJFeHBlY3RlZCB7bWV0YVsndG90YWxfdHgnXX0gcmVwbGF5ZWQgdHgsIGdvdCB7Y291bnR9IgogICAgICAgIGFzc2VydCByZWNfc3RhdGVbImdsb2JhbF9yb290Il0gPT0gbWV0YVsiZ2xvYmFsX3Jvb3QiXSwgIlJlY29uc3RydWN0ZWQgZ2xvYmFsIHJvb3QgbWlzbWF0Y2giCiAgICAgICAgYXNzZXJ0IHJlY19zdGF0ZVsic2hhcmRfcm9vdHMiXSA9PSBtZXRhWyJzaGFyZF9yb290cyJdLCAiUmVjb25zdHJ1Y3RlZCBzaGFyZCByb290cyBtaXNtYXRjaCIKICAgICAgICBhc3NlcnQgcmVjX3N0YXRlWyJzaGFyZF9zZXFzIl0gPT0gbWV0YVsic2hhcmRfc2VxcyJdLCAiUmVjb25zdHJ1Y3RlZCBzaGFyZCBzZXFzIG1pc21hdGNoIgoKICAgICAgICAjIDMuIE5lZ2F0aXZlIGZhaWwtY2xvc2VkIHRlc3RzCiAgICAgICAgbmVnX3Jlc3VsdHMgPSB7fQoKICAgICAgICAjIDNhLiBUcnVuY2F0ZWQgdHhsb2cgcmVjb3JkIC0+IDMxMwogICAgICAgIHNfdHJ1bmMgPSBvcy5wYXRoLmpvaW4odG1wX3Jvb3QsICJuZWdfdHJ1bmNhdGVkIikKICAgICAgICBjb3B5X3N0b3JlKGJhc2Vfc3RvcmUsIHNfdHJ1bmMpCiAgICAgICAgdGZpbGUgPSBmaXJzdF90eF9maWxlKHNfdHJ1bmMsIDMpCiAgICAgICAgd2l0aCBvcGVuKHRmaWxlLCAicmIiKSBhcyBmOgogICAgICAgICAgICByYXcgPSBmLnJlYWQoKQogICAgICAgIHdpdGggb3Blbih0ZmlsZSwgIndiIikgYXMgZjoKICAgICAgICAgICAgZi53cml0ZShyYXdbOiBsZW4ocmF3KSAvLyAyXSkKICAgICAgICByYywgXywgXywgcmVhc29uID0gcmVwbGF5X2FuZF9yZWNvbnN0cnVjdChzX3RydW5jKQogICAgICAgIGFzc2VydCByYyA9PSBFUlJfVFhMT0dfUkVQTEFZLCBmIkV4cGVjdGVkIDMxMyBvbiB0cnVuY2F0ZWQgdHhsb2csIGdvdCB7cmN9ICh7cmVhc29ufSkiCiAgICAgICAgbmVnX3Jlc3VsdHNbInRydW5jYXRlZF90eGxvZyJdID0geyJyYyI6IHJjLCAiZXhwZWN0ZWQiOiBFUlJfVFhMT0dfUkVQTEFZLCAicmVhc29uIjogcmVhc29ufQoKICAgICAgICAjIDNiLiBDb3JydXB0ZWQgdHhsb2cgcmVjb3JkIGhhc2ggLT4gMzEzCiAgICAgICAgc19jb3JyID0gb3MucGF0aC5qb2luKHRtcF9yb290LCAibmVnX2NvcnJ1cHQiKQogICAgICAgIGNvcHlfc3RvcmUoYmFzZV9zdG9yZSwgc19jb3JyKQogICAgICAgIHRmaWxlID0gZmlyc3RfdHhfZmlsZShzX2NvcnIsIDQpCiAgICAgICAgd2l0aCBvcGVuKHRmaWxlLCAiciIsIGVuY29kaW5nPSJ1dGYtOCIpIGFzIGY6CiAgICAgICAgICAgIHJlYyA9IGpzb24ubG9hZHMoZi5yZWFkKCkpCiAgICAgICAgcmVjWyJyZWNvcmRfaGFzaCJdID0gMSBpZiByZWNbInJlY29yZF9oYXNoIl0gIT0gMSBlbHNlIDIKICAgICAgICB3aXRoIG9wZW4odGZpbGUsICJ3YiIpIGFzIGY6CiAgICAgICAgICAgIGYud3JpdGUoY2Fub25pY2FsX2J5dGVzKHJlYykgKyBiIlxuIikKICAgICAgICByYywgXywgXywgcmVhc29uID0gcmVwbGF5X2FuZF9yZWNvbnN0cnVjdChzX2NvcnIpCiAgICAgICAgYXNzZXJ0IHJjID09IEVSUl9UWExPR19SRVBMQVksIGYiRXhwZWN0ZWQgMzEzIG9uIGNvcnJ1cHRlZCByZWNvcmRfaGFzaCwgZ290IHtyY30gKHtyZWFzb259KSIKICAgICAgICBuZWdfcmVzdWx0c1siY29ycnVwdGVkX3JlY29yZF9oYXNoIl0gPSB7InJjIjogcmMsICJleHBlY3RlZCI6IEVSUl9UWExPR19SRVBMQVksICJyZWFzb24iOiByZWFzb259CgogICAgICAgICMgM2MuIFNlcXVlbmNlIGdhcCAoc2VxIGp1bXBzIDEgLT4gMykgLT4gMzEzCiAgICAgICAgc19nYXAgPSBvcy5wYXRoLmpvaW4odG1wX3Jvb3QsICJuZWdfc2VxX2dhcCIpCiAgICAgICAgY29weV9zdG9yZShiYXNlX3N0b3JlLCBzX2dhcCkKICAgICAgICBzZGlyID0gb3MucGF0aC5qb2luKHNfZ2FwLCAidHhsb2ciLCAic2hhcmQtMDAiKQogICAgICAgIHNlY29uZF90eCA9IG9zLnBhdGguam9pbihzZGlyLCBzb3J0ZWQoZiBmb3IgZiBpbiBvcy5saXN0ZGlyKHNkaXIpIGlmIGYuZW5kc3dpdGgoIi50eCIpKVsxXSkKICAgICAgICB3aXRoIG9wZW4oc2Vjb25kX3R4LCAiciIsIGVuY29kaW5nPSJ1dGYtOCIpIGFzIGY6CiAgICAgICAgICAgIHJlYyA9IGpzb24ubG9hZHMoZi5yZWFkKCkpCiAgICAgICAgcmVjWyJzZXEiXSA9IDMKICAgICAgICByZWNbInJlY29yZF9oYXNoIl0gPSB0eGxvZ19oYXNoKHJlY1sic2hhcmRfaWQiXSwgcmVjWyJzZXEiXSwgcmVjWyJ0eF9oYXNoIl0sIHJlY1sibmV3X3Jvb3QiXSkKICAgICAgICB3aXRoIG9wZW4oc2Vjb25kX3R4LCAid2IiKSBhcyBmOgogICAgICAgICAgICBmLndyaXRlKGNhbm9uaWNhbF9ieXRlcyhyZWMpICsgYiJcbiIpCiAgICAgICAgcmMsIF8sIF8sIHJlYXNvbiA9IHJlcGxheV9hbmRfcmVjb25zdHJ1Y3Qoc19nYXApCiAgICAgICAgYXNzZXJ0IHJjID09IEVSUl9UWExPR19SRVBMQVksIGYiRXhwZWN0ZWQgMzEzIG9uIHNlcSBnYXAsIGdvdCB7cmN9ICh7cmVhc29ufSkiCiAgICAgICAgbmVnX3Jlc3VsdHNbInNlcV9nYXAiXSA9IHsicmMiOiByYywgImV4cGVjdGVkIjogRVJSX1RYTE9HX1JFUExBWSwgInJlYXNvbiI6IHJlYXNvbn0KCiAgICAgICAgIyAzZC4gRHVwbGljYXRlL3Jld291bmQgc2VxIChwcmV2X3NlcT0xLCBzZXE9MSkgLT4gMzEzCiAgICAgICAgc19kdXAgPSBvcy5wYXRoLmpvaW4odG1wX3Jvb3QsICJuZWdfc2VxX2R1cCIpCiAgICAgICAgY29weV9zdG9yZShiYXNlX3N0b3JlLCBzX2R1cCkKICAgICAgICBzZGlyID0gb3MucGF0aC5qb2luKHNfZHVwLCAidHhsb2ciLCAic2hhcmQtMDAiKQogICAgICAgIHNlY29uZF90eCA9IG9zLnBhdGguam9pbihzZGlyLCBzb3J0ZWQoZiBmb3IgZiBpbiBvcy5saXN0ZGlyKHNkaXIpIGlmIGYuZW5kc3dpdGgoIi50eCIpKVsxXSkKICAgICAgICB3aXRoIG9wZW4oc2Vjb25kX3R4LCAiciIsIGVuY29kaW5nPSJ1dGYtOCIpIGFzIGY6CiAgICAgICAgICAgIHJlYyA9IGpzb24ubG9hZHMoZi5yZWFkKCkpCiAgICAgICAgcmVjWyJzZXEiXSA9IDEKICAgICAgICByZWNbInJlY29yZF9oYXNoIl0gPSB0eGxvZ19oYXNoKHJlY1sic2hhcmRfaWQiXSwgcmVjWyJzZXEiXSwgcmVjWyJ0eF9oYXNoIl0sIHJlY1sibmV3X3Jvb3QiXSkKICAgICAgICB3aXRoIG9wZW4oc2Vjb25kX3R4LCAid2IiKSBhcyBmOgogICAgICAgICAgICBmLndyaXRlKGNhbm9uaWNhbF9ieXRlcyhyZWMpICsgYiJcbiIpCiAgICAgICAgcmMsIF8sIF8sIHJlYXNvbiA9IHJlcGxheV9hbmRfcmVjb25zdHJ1Y3Qoc19kdXApCiAgICAgICAgYXNzZXJ0IHJjID09IEVSUl9UWExPR19SRVBMQVksIGYiRXhwZWN0ZWQgMzEzIG9uIGR1cGxpY2F0ZSBzZXEsIGdvdCB7cmN9ICh7cmVhc29ufSkiCiAgICAgICAgbmVnX3Jlc3VsdHNbInNlcV9kdXAiXSA9IHsicmMiOiByYywgImV4cGVjdGVkIjogRVJSX1RYTE9HX1JFUExBWSwgInJlYXNvbiI6IHJlYXNvbn0KCiAgICAgICAgIyAzZS4gU3RhbGUgYmFzZV9yb290IGR1cmluZyByZXBsYXkgLT4gMzA0CiAgICAgICAgc19zdGFsZSA9IG9zLnBhdGguam9pbih0bXBfcm9vdCwgIm5lZ19zdGFsZV9yb290IikKICAgICAgICBjb3B5X3N0b3JlKGJhc2Vfc3RvcmUsIHNfc3RhbGUpCiAgICAgICAgc2RpciA9IG9zLnBhdGguam9pbihzX3N0YWxlLCAidHhsb2ciLCAic2hhcmQtMDAiKQogICAgICAgIHNlY29uZF90eCA9IG9zLnBhdGguam9pbihzZGlyLCBzb3J0ZWQoZiBmb3IgZiBpbiBvcy5saXN0ZGlyKHNkaXIpIGlmIGYuZW5kc3dpdGgoIi50eCIpKVsxXSkKICAgICAgICB3aXRoIG9wZW4oc2Vjb25kX3R4LCAiciIsIGVuY29kaW5nPSJ1dGYtOCIpIGFzIGY6CiAgICAgICAgICAgIHJlYyA9IGpzb24ubG9hZHMoZi5yZWFkKCkpCiAgICAgICAgcmVjWyJiYXNlX3Jvb3QiXSA9IHJlY1siYmFzZV9yb290Il0gKyAxCiAgICAgICAgd2l0aCBvcGVuKHNlY29uZF90eCwgIndiIikgYXMgZjoKICAgICAgICAgICAgZi53cml0ZShjYW5vbmljYWxfYnl0ZXMocmVjKSArIGIiXG4iKQogICAgICAgIHJjLCBfLCBfLCByZWFzb24gPSByZXBsYXlfYW5kX3JlY29uc3RydWN0KHNfc3RhbGUpCiAgICAgICAgYXNzZXJ0IHJjID09IEVSUl9TVEFMRV9DQVMsIGYiRXhwZWN0ZWQgMzA0IG9uIHN0YWxlIGJhc2Vfcm9vdCwgZ290IHtyY30gKHtyZWFzb259KSIKICAgICAgICBuZWdfcmVzdWx0c1sic3RhbGVfcm9vdCJdID0geyJyYyI6IHJjLCAiZXhwZWN0ZWQiOiBFUlJfU1RBTEVfQ0FTLCAicmVhc29uIjogcmVhc29ufQoKICAgICAgICAjIDNmLiBPdXQtb2YtcmFuZ2Ugc2hhcmRfaWQgLT4gMzExCiAgICAgICAgc19zaGFyZCA9IG9zLnBhdGguam9pbih0bXBfcm9vdCwgIm5lZ19iYWRfc2hhcmQiKQogICAgICAgIGNvcHlfc3RvcmUoYmFzZV9zdG9yZSwgc19zaGFyZCkKICAgICAgICB0ZmlsZSA9IGZpcnN0X3R4X2ZpbGUoc19zaGFyZCwgNSkKICAgICAgICB3aXRoIG9wZW4odGZpbGUsICJyIiwgZW5jb2Rpbmc9InV0Zi04IikgYXMgZjoKICAgICAgICAgICAgcmVjID0ganNvbi5sb2FkcyhmLnJlYWQoKSkKICAgICAgICByZWNbInNoYXJkX2lkIl0gPSA2NAogICAgICAgIHdpdGggb3Blbih0ZmlsZSwgIndiIikgYXMgZjoKICAgICAgICAgICAgZi53cml0ZShjYW5vbmljYWxfYnl0ZXMocmVjKSArIGIiXG4iKQogICAgICAgIHJjLCBfLCBfLCByZWFzb24gPSByZXBsYXlfYW5kX3JlY29uc3RydWN0KHNfc2hhcmQpCiAgICAgICAgYXNzZXJ0IHJjID09IEVSUl9CQURfU0hBUkQsIGYiRXhwZWN0ZWQgMzExIG9uIGJhZCBzaGFyZF9pZCwgZ290IHtyY30gKHtyZWFzb259KSIKICAgICAgICBuZWdfcmVzdWx0c1siYmFkX3NoYXJkIl0gPSB7InJjIjogcmMsICJleHBlY3RlZCI6IEVSUl9CQURfU0hBUkQsICJyZWFzb24iOiByZWFzb259CgogICAgICAgICMgM2cuIE1pc3Npbmcgc2hhcmQgb2JqZWN0IC0+IDMwNgogICAgICAgIHNfbWlzcyA9IG9zLnBhdGguam9pbih0bXBfcm9vdCwgIm5lZ19taXNzaW5nX3NoYXJkX29iaiIpCiAgICAgICAgY29weV9zdG9yZShiYXNlX3N0b3JlLCBzX21pc3MpCiAgICAgICAgdGZpbGUgPSBmaXJzdF90eF9maWxlKHNfbWlzcywgNykKICAgICAgICB3aXRoIG9wZW4odGZpbGUsICJyIiwgZW5jb2Rpbmc9InV0Zi04IikgYXMgZjoKICAgICAgICAgICAgcmVjID0ganNvbi5sb2FkcyhmLnJlYWQoKSkKICAgICAgICBkID0gcmVjWyJzaGFyZF9vYmoiXQogICAgICAgIG9zLnJlbW92ZShvcy5wYXRoLmpvaW4oc19taXNzLCAib2JqZWN0cyIsICJzaGFyZCIsIGRbOjJdLCBkKSkKICAgICAgICByYywgXywgXywgcmVhc29uID0gcmVwbGF5X2FuZF9yZWNvbnN0cnVjdChzX21pc3MpCiAgICAgICAgYXNzZXJ0IHJjID09IEVSUl9EQU5HTElOR19FREdFLCBmIkV4cGVjdGVkIDMwNiBvbiBtaXNzaW5nIHNoYXJkIG9iamVjdCwgZ290IHtyY30gKHtyZWFzb259KSIKICAgICAgICBuZWdfcmVzdWx0c1sibWlzc2luZ19zaGFyZF9vYmoiXSA9IHsicmMiOiByYywgImV4cGVjdGVkIjogRVJSX0RBTkdMSU5HX0VER0UsICJyZWFzb24iOiByZWFzb259CgogICAgICAgICMgM2guIFRhbXBlcmVkIHNoYXJkIG9iamVjdCBieXRlcyAtPiAzMDIKICAgICAgICBzX3RhbXAgPSBvcy5wYXRoLmpvaW4odG1wX3Jvb3QsICJuZWdfdGFtcGVyZWRfc2hhcmRfb2JqIikKICAgICAgICBjb3B5X3N0b3JlKGJhc2Vfc3RvcmUsIHNfdGFtcCkKICAgICAgICB0ZmlsZSA9IGZpcnN0X3R4X2ZpbGUoc190YW1wLCA5KQogICAgICAgIHdpdGggb3Blbih0ZmlsZSwgInIiLCBlbmNvZGluZz0idXRmLTgiKSBhcyBmOgogICAgICAgICAgICByZWMgPSBqc29uLmxvYWRzKGYucmVhZCgpKQogICAgICAgIGQgPSByZWNbInNoYXJkX29iaiJdCiAgICAgICAgb3BhdGggPSBvcy5wYXRoLmpvaW4oc190YW1wLCAib2JqZWN0cyIsICJzaGFyZCIsIGRbOjJdLCBkKQogICAgICAgIHdpdGggb3BlbihvcGF0aCwgImFiIikgYXMgZjoKICAgICAgICAgICAgZi53cml0ZShiIiAiKQogICAgICAgIHJjLCBfLCBfLCByZWFzb24gPSByZXBsYXlfYW5kX3JlY29uc3RydWN0KHNfdGFtcCkKICAgICAgICBhc3NlcnQgcmMgPT0gRVJSX0JBRF9IQVNILCBmIkV4cGVjdGVkIDMwMiBvbiB0YW1wZXJlZCBzaGFyZCBvYmplY3QsIGdvdCB7cmN9ICh7cmVhc29ufSkiCiAgICAgICAgbmVnX3Jlc3VsdHNbInRhbXBlcmVkX3NoYXJkX29iaiJdID0geyJyYyI6IHJjLCAiZXhwZWN0ZWQiOiBFUlJfQkFEX0hBU0gsICJyZWFzb24iOiByZWFzb259CgogICAgICAgIHByaW50KGpzb24uZHVtcHMoewogICAgICAgICAgICAic3RhdHVzIjogIlBBU1MiLAogICAgICAgICAgICAic2hhcmRzX2NvdmVyZWQiOiBTSEFSRF9DT1VOVCwKICAgICAgICAgICAgInRvdGFsX3R4X3JlcGxheWVkIjogY291bnQsCiAgICAgICAgICAgICJyZWNvbnN0cnVjdGVkX2dsb2JhbF9yb290IjogcmVjX3N0YXRlWyJnbG9iYWxfcm9vdCJdLAogICAgICAgICAgICAibWF0Y2hlc19wcmVfY3Jhc2hfcm9vdCI6IFRydWUsCiAgICAgICAgICAgICJnc19wYXJpdHlfY2hlY2tzIjogbGVuKGdzX3Bhcml0eSksCiAgICAgICAgICAgICJnc19wYXJpdHkiOiBnc19wYXJpdHksCiAgICAgICAgICAgICJuZWdhdGl2ZV9wYXNzIjogbGVuKG5lZ19yZXN1bHRzKSwKICAgICAgICAgICAgIm5lZ2F0aXZlX3Rlc3RzIjogbmVnX3Jlc3VsdHMsCiAgICAgICAgICAgICJlbGZfaW5fZ2l0IjogMCwKICAgICAgICB9LCBpbmRlbnQ9MikpCiAgICBmaW5hbGx5OgogICAgICAgIGlmIG9zLnBhdGguaXNkaXIodG1wX3Jvb3QpOgogICAgICAgICAgICBzaHV0aWwucm10cmVlKHRtcF9yb290KQoKCmlmIF9fbmFtZV9fID09ICJfX21haW5fXyI6CiAgICBtYWluKCkK\',\n    }\n    for _flg in list(_EMBS.keys()):\n        if len(_sys.argv) > 1 and _sys.argv[1] == _flg:\n            _code = _b64.b64decode(_EMBS[_flg]).decode(\'utf-8\')\n            _sys.argv = [_sys.argv[0]] + _sys.argv[2:]\n            _ns = {\'__name__\': \'__main__\', \'__file__\': __file__, \'__package__\': None}\n            exec(compile(_code, _sys.argv[0] + \'::\' + _flg, \'exec\'), _ns)\n            _sys.exit(0)\n_gs_maybe_dispatch_embedded()\n# --- End unified runner dispatch ---\nimport glob\nimport hashlib\nimport json\nimport os\nimport random\nimport re\nimport struct\nimport subprocess\nimport time\n\nREPO = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))\nSEED_COMPILER = os.path.join(REPO, "bootstrap", "gs-seed.x86_64.elf")\nMODULE_REL = "std/symbol_store.gs"\nMOD_PATH = os.path.join(REPO, MODULE_REL)\n\nFN_RE = re.compile(r"(?m)^\\s*fn\\s+([A-Za-z_][A-Za-z0-9_]*)\\s*\\(([^)]*)\\)")\nHASH_MOD = 2147483647\nHASH_MUL = 65599\n\n\ndef parse_fns(path):\n    with open(path, "r", encoding="utf-8", errors="ignore") as f:\n        text = f.read()\n    out = []\n    for name, params in FN_RE.findall(text):\n        p = [x.strip() for x in params.split(",") if x.strip()]\n        out.append((name, len(p)))\n    return out\n\n\ndef check_std_names_and_arity(target_path):\n    other_names = set()\n    target_abs = os.path.abspath(target_path)\n    for p in sorted(glob.glob(os.path.join(REPO, "std", "*.gs"))):\n        if os.path.abspath(p) == target_abs:\n            continue\n        for name, _ in parse_fns(p):\n            if name != "main":\n                other_names.add(name)\n\n    fns = parse_fns(target_path)\n    seen = set()\n    dups = []\n    over6 = []\n    max_arity = 0\n    for name, arity in fns:\n        max_arity = max(max_arity, arity)\n        if arity > 6:\n            over6.append((name, arity))\n        if name == "main":\n            continue\n        if name in other_names or name in seen:\n            dups.append(name)\n        seen.add(name)\n    if dups:\n        raise AssertionError(f"Duplicate fn names in {target_path}: {dups}")\n    if over6:\n        raise AssertionError(f"Functions >6 args in {target_path}: {over6}")\n    return {"fn_count": len(fns), "dup_count": 0, "max_arity": max_arity}\n\n\ndef inspect_elf_static(elf_path):\n    with open(elf_path, "rb") as f:\n        data = f.read()\n    if data[:4] != b"\\x7fELF" or data[4] != 2:\n        raise AssertionError(f"Not an ELF64 binary: {elf_path}")\n    e_phoff = struct.unpack_from("<Q", data, 32)[0]\n    e_shoff = struct.unpack_from("<Q", data, 40)[0]\n    e_phentsize, e_phnum, e_shentsize, e_shnum = struct.unpack_from("<HHHH", data, 54)\n    PT_INTERP, PT_DYNAMIC, SHT_DYNAMIC, DT_NEEDED = 3, 2, 6, 1\n    interp = dyn_ph = 0\n    for i in range(e_phnum):\n        p_type = struct.unpack_from("<I", data, e_phoff + i * e_phentsize)[0]\n        if p_type == PT_INTERP:\n            interp += 1\n        elif p_type == PT_DYNAMIC:\n            dyn_ph += 1\n    dyn_sec = needed = 0\n    for i in range(e_shnum):\n        off = e_shoff + i * e_shentsize\n        sh_type = struct.unpack_from("<I", data, off + 4)[0]\n        if sh_type == SHT_DYNAMIC:\n            dyn_sec += 1\n            sh_offset = struct.unpack_from("<Q", data, off + 24)[0]\n            sh_size = struct.unpack_from("<Q", data, off + 32)[0]\n            for d_off in range(sh_offset, sh_offset + sh_size, 16):\n                d_tag = struct.unpack_from("<q", data, d_off)[0]\n                if d_tag == DT_NEEDED:\n                    needed += 1\n                elif d_tag == 0:\n                    break\n    return interp, max(dyn_sec, dyn_ph), needed\n\n\ndef det_compile(src_path, out_path):\n    cmd = [\n        SEED_COMPILER,\n        "--det-compile",\n        src_path,\n        out_path,\n        "--no-isolate",\n        "--regions",\n        "0",\n        "--scalars",\n        "0",\n    ]\n    r = subprocess.run(cmd, cwd=REPO, capture_output=True, text=True, timeout=30)\n    if r.returncode != 0:\n        raise AssertionError(\n            f"Compile failed for {src_path} (rc={r.returncode}): {r.stdout} {r.stderr}"\n        )\n    with open(out_path, "rb") as f:\n        b = f.read()\n    return len(b), hashlib.sha256(b).hexdigest()\n\n\ndef run_isolated(elf_path, expected_val):\n    r = subprocess.run(\n        [elf_path],\n        input=struct.pack("<q", 0),\n        env={},\n        capture_output=True,\n        timeout=10,\n    )\n    if r.returncode != 0:\n        raise AssertionError(f"Unexpected process rc={r.returncode} for {elf_path}")\n    if len(r.stdout) != 8:\n        raise AssertionError(f"Expected 8-byte i64 stdout, got {len(r.stdout)} bytes")\n    val = struct.unpack("<q", r.stdout)[0]\n    if val != expected_val:\n        raise AssertionError(f"Expected {expected_val}, got {val} for {elf_path}")\n    return val\n\n\n# ---- Pure-Python mirror of std/symbol_store.gs hashing & merge rules ----\ndef mix_step(acc, val):\n    return (((acc % HASH_MOD) * HASH_MUL) + (val % HASH_MOD) + 17) % HASH_MOD\n\n\ndef hash_symbol(kind, name_hash, arity, eff_mask, body_hash):\n    h = 216613626\n    for v in (kind, name_hash, arity, eff_mask, body_hash):\n        h = mix_step(h, v)\n    return 1 if h == 0 else h\n\n\ndef combine_pair(a, b):\n    a %= HASH_MOD\n    b %= HASH_MOD\n    lo, hi = (a, b) if a <= b else (b, a)\n    h = mix_step(mix_step(911382323, lo), hi)\n    return 1 if h == 0 else h\n\n\ndef merkle_root(sym_map):\n    """Canonical order-independent Merkle root from {sym_id: sym_hash}."""\n    if not sym_map:\n        return 1\n    nodes = [combine_pair(k, v) for k, v in sorted(sym_map.items())]\n    while len(nodes) > 1:\n        nxt = []\n        for i in range(0, len(nodes), 2):\n            if i + 1 < len(nodes):\n                nxt.append(combine_pair(nodes[i], nodes[i + 1]))\n            else:\n                nxt.append(nodes[i])\n        nodes = nxt\n    return nodes[0]\n\n\ndef apply_tx_batch(base_symbols, tx_list):\n    """Deterministic merge engine matching std/symbol_store.gs conflict codes."""\n    state = dict(base_symbols)\n    pending = {}\n    committed = 0\n    idempotent = 0\n    conflicts_305 = 0\n    stale_304 = 0\n    latencies_ms = []\n\n    for sym_id, expect_h, new_h in tx_list:\n        t0 = time.perf_counter()\n        cur_h = state.get(sym_id, 0)\n        if sym_id in pending:\n            prev_expect, prev_new = pending[sym_id]\n            if prev_new == new_h:\n                idempotent += 1\n            elif prev_expect == expect_h:\n                conflicts_305 += 1\n            else:\n                stale_304 += 1\n        elif cur_h != expect_h:\n            stale_304 += 1\n        else:\n            pending[sym_id] = (expect_h, new_h)\n            committed += 1\n        latencies_ms.append((time.perf_counter() - t0) * 1000.0)\n\n    for sym_id, (_, new_h) in pending.items():\n        state[sym_id] = new_h\n    latencies_ms.sort()\n    p95 = latencies_ms[int(len(latencies_ms) * 0.95) - 1] if latencies_ms else 0.0\n    return merkle_root(state), committed, idempotent, conflicts_305, stale_304, round(p95, 4)\n\n\ndef run_concurrency_sim():\n    results = {}\n    for n_tx in (100, 1000):\n        base = {i: hash_symbol(1, i, 2, 1, 1000 + i) for i in range(1, n_tx + 1)}\n        # 1. Disjoint commuting txs in two opposite random orders\n        txs = [(i, base[i], hash_symbol(1, i, 2, 1, 5000 + i)) for i in range(1, n_tx + 1)]\n        rng1 = random.Random(42 + n_tx)\n        rng2 = random.Random(99 + n_tx)\n        order1 = list(txs)\n        order2 = list(txs)\n        rng1.shuffle(order1)\n        rng2.shuffle(order2)\n        root1, c1, _, cf1, st1, p95_1 = apply_tx_batch(base, order1)\n        root2, c2, _, cf2, st2, _ = apply_tx_batch(base, order2)\n        assert root1 == root2, f"Non-commutative root for {n_tx} disjoint txs"\n        assert c1 == n_tx and c2 == n_tx and cf1 == 0 and st1 == 0 and cf2 == 0 and st2 == 0\n\n        # 2. Mixed batch: idempotent + divergent (305) + stale CAS (304)\n        mixed = list(txs[: n_tx - 10])\n        # 4 idempotent duplicates\n        for k in range(1, 5):\n            mixed.append((k, base[k], hash_symbol(1, k, 2, 1, 5000 + k)))\n        # 3 divergent same-base conflicts (305)\n        for k in range(5, 8):\n            mixed.append((k, base[k], hash_symbol(1, k, 2, 1, 9000 + k)))\n        # 3 stale CAS (304)\n        for k in range(n_tx - 2, n_tx + 1):\n            mixed.append((k, base[k] + 7, hash_symbol(1, k, 2, 1, 7000 + k)))\n\n        _, cm, idem, cf, st, p95_m = apply_tx_batch(base, mixed)\n        assert idem == 4, f"Expected 4 idempotent, got {idem}"\n        assert cf == 3, f"Expected 3 divergent conflicts (305), got {cf}"\n        assert st == 3, f"Expected 3 stale CAS (304), got {st}"\n        assert cm == n_tx - 10, f"Expected {n_tx - 10} committed, got {cm}"\n        results[f"tx_{n_tx}"] = {\n            "disjoint_root": root1,\n            "commutative": True,\n            "disjoint_p95_ms": p95_1,\n            "mixed_committed": cm,\n            "idempotent_converged": idem,\n            "divergent_305_blocked": cf,\n            "stale_304_blocked": st,\n            "mixed_p95_ms": p95_m,\n        }\n    return results\n\n\ndef main():\n    tmp_files = []\n    try:\n        arity_stats = check_std_names_and_arity(MOD_PATH)\n\n        out1 = "/tmp/gs_p3_symstore_1.elf"\n        out2 = "/tmp/gs_p3_symstore_2.elf"\n        tmp_files.extend([out1, out2])\n        sz1, sha1 = det_compile(MOD_PATH, out1)\n        sz2, sha2 = det_compile(MOD_PATH, out2)\n        if sha1 != sha2 or sz1 != sz2:\n            raise AssertionError(f"Non-deterministic build: {sha1} != {sha2}")\n        interp, dyn_sec, needed = inspect_elf_static(out1)\n        if interp != 0 or dyn_sec != 0 or needed != 0:\n            raise AssertionError(f"Non-zero dynamic metadata: {interp}/{dyn_sec}/{needed}")\n        run_isolated(out1, 0)\n\n        # External fail-closed negative tests (mutated main() in /tmp/ only)\n        anchor = "fn main(x:int) -> int = symstore_selftest(x);"\n        src_text = open(MOD_PATH, "r", encoding="utf-8").read()\n        assert anchor in src_text, f"Missing anchor: {anchor}"\n        neg_cases = [\n            ("bad_node_kind", "fn main(x:int) -> int = symstore_validate_node(99 + (x & 0), 11, 2, 0, 0);", 301),\n            ("bad_hash", "fn main(x:int) -> int = symstore_validate_node(1 + (x & 0), 0, 2, 0, 0);", 302),\n            ("bad_arity", "fn main(x:int) -> int = symstore_validate_node(1 + (x & 0), 11, 7, 0, 0);", 303),\n            ("stale_cas", "fn main(x:int) -> int = symstore_check_cas(11 + (x & 0), 12, 13);", 304),\n            ("conflict_divergent", "fn main(x:int) -> int = symstore_detect_conflict(11 + (x & 0), 10, 20, 11, 10, 30);", 305),\n            ("dangling_edge", "fn main(x:int) -> int = symstore_validate_edge(11 + (x & 0), 0, 1);", 306),\n            ("cycle_edge", "fn main(x:int) -> int = symstore_validate_edge(11 + (x & 0), 11, 1);", 307),\n            ("effect_widen", "fn main(x:int) -> int = symstore_check_effect_narrow(1 + (x & 0), 17);", 308),\n            ("bad_tx_flags", "fn main(x:int) -> int = symstore_validate_tx(10 + (x & 0), 10, 11, 12, 13, 1);", 309),\n            ("bad_cli_op", "fn main(x:int) -> int = symstore_cli_check(99 + (x & 0), 1, 0, 1);", 310),\n            ("bad_shard_id", "fn main(x:int) -> int = symstore_check_lock_order(64 + (x & 0), 1);", 311),\n            ("bad_lock_order", "fn main(x:int) -> int = symstore_check_lock_order(12 + (x & 0), 3);", 312),\n            ("reentrant_lock_order", "fn main(x:int) -> int = symstore_check_lock_order(5 + (x & 0), 5);", 312),\n            ("bad_txlog_replay_seq", "fn main(x:int) -> int = symstore_validate_txlog_record(7 + (x & 0), 2, 2, 11, 12, 13);", 313),\n            ("bad_txlog_shard", "fn main(x:int) -> int = symstore_validate_txlog_record(64 + (x & 0), 2, 1, 11, 12, 13);", 311),\n            ("replay_step_stale_root", "fn main(x:int) -> int = symstore_replay_step_ok(1 + (x & 0), 2, 11, 13);", 304),\n            ("replay_step_nonmono", "fn main(x:int) -> int = symstore_replay_step_ok(2 + (x & 0), 2, 11, 11);", 313),\n            ("shard_lock_first_bad", "fn main(x:int) -> int = symstore_shard_lock_first(0 - 1 + (x & 0), 3);", 311),\n        ]\n        # Positive compiled checks for 64-shard routing, lock ordering & txlog replay\n        pos_cases = [\n            ("shard_route_pos", "fn main(x:int) -> int = sym_shard_id(65 + (x & 0));", 1),\n            ("shard_route_neg", "fn main(x:int) -> int = sym_shard_id(0 - 1 + (x & 0));", 63),\n            ("shard_lock_first", "fn main(x:int) -> int = symstore_shard_lock_first(12 + (x & 0), 3);", 3),\n            ("shard_lock_second", "fn main(x:int) -> int = symstore_shard_lock_second(12 + (x & 0), 3);", 12),\n            ("shard_lock_ok", "fn main(x:int) -> int = symstore_check_lock_order(3 + (x & 0), 12);", 0),\n            ("txlog_record_ok", "fn main(x:int) -> int = symstore_validate_txlog_record(7 + (x & 0), 2, 1, 11, 12, 13);", 0),\n            ("replay_step_ok", "fn main(x:int) -> int = symstore_replay_step_ok(1 + (x & 0), 2, 11, 11);", 0),\n        ]\n        pos_results = {}\n        for name, repl, exp_rc in pos_cases:\n            t_gs = f"/tmp/gs_p3_pos_{name}.gs"\n            t_elf = f"/tmp/gs_p3_pos_{name}.elf"\n            tmp_files.extend([t_gs, t_elf])\n            with open(t_gs, "w", encoding="utf-8") as f:\n                f.write(src_text.replace(anchor, repl, 1))\n            det_compile(t_gs, t_elf)\n            got = run_isolated(t_elf, exp_rc)\n            pos_results[name] = {"rc": got, "expected": exp_rc}\n        neg_results = {}\n        for name, repl, exp_rc in neg_cases:\n            t_gs = f"/tmp/gs_p3_neg_{name}.gs"\n            t_elf = f"/tmp/gs_p3_neg_{name}.elf"\n            tmp_files.extend([t_gs, t_elf])\n            with open(t_gs, "w", encoding="utf-8") as f:\n                f.write(src_text.replace(anchor, repl, 1))\n            det_compile(t_gs, t_elf)\n            got = run_isolated(t_elf, exp_rc)\n            neg_results[name] = {"rc": got, "expected": exp_rc}\n\n        sim = run_concurrency_sim()\n\n        print(json.dumps({\n            "status": "PASS",\n            "module": MODULE_REL,\n            "bytes": sz1,\n            "sha256": sha1,\n            "det": True,\n            "interp": interp,\n            "dyn_sec": dyn_sec,\n            "needed": needed,\n            "selftest_rc": 0,\n            **arity_stats,\n            "positive_pass": len(pos_results),\n            "positive_tests": pos_results,\n            "negative_pass": len(neg_results),\n            "negative_tests": neg_results,\n            "concurrency_sim": sim,\n            "elf_in_git": 0,\n        }, indent=2))\n    finally:\n        for p in tmp_files:\n            if os.path.exists(p):\n                os.remove(p)\n\n\n# --- merged scripts/test-native-symstore-parity.py (--selftest-native-symstore-parity) ---\nif \'--selftest-native-symstore-parity\' in __import__(\'sys\').argv[1:]:\n    import sys as _sys\n    _old_argv = _sys.argv[:]\n    _sys.argv = [_old_argv[0]] + [a for a in _old_argv[1:] if a != \'--selftest-native-symstore-parity\']\n    _ns = {\'__name__\': \'__main__\', \'__file__\': \'scripts/test-phase3-symbol-store.py\'}\n    try:\n        exec(compile(\'#!/usr/bin/env python3\\n"""Differential parity test: pure-GS std/symbol_store.gs vs scripts/gs-symbol-store.py.\\n\\nCompiles std/symbol_store.gs (plus temporary mutated main() harnesses) deterministically\\ninto /tmp/ using bootstrap/gs-seed.x86_64.elf, verifies zero-libc ELF64 hygiene\\n(DET=true, INTERP=0, DYN_SEC=0, NEEDED=0), executes under env -i PATH="", and compares\\npure-GS verdicts and fail-closed error codes (0, 301..313) against scripts/gs-symbol-store.py\\nacross positive, idempotent, update, crash/replay, and negative cases.\\n\\nPhase 0 Moratorium: ZERO .elf committed; all temp binaries & stores cleaned up in finally:.\\n"""\\n\\n# --- Unified runner subcommand dispatch (ARCH-1f consolidation) ---\\ndef _gs_maybe_dispatch_embedded() -> None:\\n    import base64 as _b64, sys as _sys\\n    _EMBS = {\\n        \\\'--snapshot-ci\\\': \\\'IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwoiIiJEZXRlcm1pbmlzdGljIENJIGNvbnRyYWN0IHRlc3QgZm9yIGdzX3N5bXN0b3JlX2VuZ2luZS5lbGYgc25hcHNob3QgY2hlY2twb2ludCwKV0FMIGNvbXBhY3Rpb24vcm90YXRpb24sIGNyYXNoL2NvcnJ1cHRpb24gZmFpbC1jbG9zZWQgRVJSIDMxMywgPjIgTWlCIHN0cmVhbWluZyBXQUwKcmVwbGF5LCBtdWx0aS1lcG9jaCBpZGVtcG90ZW5jeSwgYW5kIHNjcmlwdHMvZ3Mtc3ltYm9sLXN0b3JlLnB5IGNvbnN1bWVyIHdpcmluZy4KIiIiCgppbXBvcnQgaW1wb3J0bGliLnV0aWwKaW1wb3J0IGpzb24KaW1wb3J0IG9zCmltcG9ydCBzaHV0aWwKaW1wb3J0IHNpZ25hbAppbXBvcnQgc3VicHJvY2VzcwppbXBvcnQgc3lzCmltcG9ydCB0ZW1wZmlsZQppbXBvcnQgdGltZQoKUkVQT19ST09UID0gb3MuZW52aXJvbi5nZXQoCiAgICAiR1NfUkVQT19ST09UIiwKICAgIG9zLnBhdGgubm9ybXBhdGgob3MucGF0aC5qb2luKG9zLnBhdGguZGlybmFtZShvcy5wYXRoLmFic3BhdGgoX19maWxlX18pKSwgIi4uIikpLAopCkNMSV9QQVRIID0gb3MuZW52aXJvbi5nZXQoCiAgICAiR1NfU1lNU1RPUkVfQ0xJX1BBVEgiLAogICAgb3MucGF0aC5qb2luKFJFUE9fUk9PVCwgInNjcmlwdHMiLCAiZ3Mtc3ltYm9sLXN0b3JlLnB5IiksCikKU0VFRF9FTEYgPSBvcy5lbnZpcm9uLmdldCgKICAgICJHU19TRUVEIiwKICAgIG9zLnBhdGguam9pbihSRVBPX1JPT1QsICJib290c3RyYXAiLCAiZ3Mtc2VlZC54ODZfNjQuZWxmIiksCikKClAgPSAyMTQ3NDgzNjQ3Ck1BU0tfMzEgPSAweDdGRkZGRkZGCgoKZGVmIGxvYWRfY2xpX21vZHVsZSgpOgogICAgc3BlYyA9IGltcG9ydGxpYi51dGlsLnNwZWNfZnJvbV9maWxlX2xvY2F0aW9uKCJnc19zeW1ib2xfc3RvcmUiLCBDTElfUEFUSCkKICAgIG1vZCA9IGltcG9ydGxpYi51dGlsLm1vZHVsZV9mcm9tX3NwZWMoc3BlYykKICAgIHNwZWMubG9hZGVyLmV4ZWNfbW9kdWxlKG1vZCkKICAgIHJldHVybiBtb2QKCgpkZWYgZW5zdXJlX2VuZ2luZV9lbGYodG1wX2Rpcik6CiAgICBlbnZfZWxmID0gb3MuZW52aXJvbi5nZXQoIkdTX1NZTVNUT1JFX0VOR0lORV9FTEYiKQogICAgaWYgZW52X2VsZiBhbmQgb3MucGF0aC5pc2ZpbGUoZW52X2VsZik6CiAgICAgICAgcmV0dXJuIGVudl9lbGYKICAgIGZvciBjYW5kIGluICgKICAgICAgICBvcy5wYXRoLmpvaW4oUkVQT19ST09ULCAiLmdzLWNhY2hlIiwgImNhcyIsICJnc19zeW1zdG9yZV9lbmdpbmUuZWxmIiksCiAgICAgICAgb3MucGF0aC5qb2luKFJFUE9fUk9PVCwgInRvb2xzIiwgImdzLXN5bWJvbC1zdG9yZSIsICJnc19zeW1zdG9yZV9lbmdpbmUuZWxmIiksCiAgICApOgogICAgICAgIGlmIG9zLnBhdGguaXNmaWxlKGNhbmQpOgogICAgICAgICAgICByZXR1cm4gY2FuZAogICAgaWYgbm90IG9zLnBhdGguaXNmaWxlKFNFRURfRUxGKToKICAgICAgICByYWlzZSBSdW50aW1lRXJyb3IoZiJtaXNzaW5nIGJvb3RzdHJhcCBzZWVkOiB7U0VFRF9FTEZ9IikKICAgIHNyY19wYXRoID0gb3MucGF0aC5qb2luKHRtcF9kaXIsICJnc19zeW1zdG9yZV9lbmdpbmUuZ3MiKQogICAgbG9jYWxfc3JjID0gb3MucGF0aC5qb2luKFJFUE9fUk9PVCwgInRvb2xzIiwgImdzLXN5bWJvbC1zdG9yZSIsICJnc19zeW1zdG9yZV9lbmdpbmUuZ3MiKQogICAgaWYgb3MucGF0aC5pc2ZpbGUobG9jYWxfc3JjKToKICAgICAgICBzaHV0aWwuY29weWZpbGUobG9jYWxfc3JjLCBzcmNfcGF0aCkKICAgIGVsc2U6CiAgICAgICAgYmxvYiA9IHN1YnByb2Nlc3MuY2hlY2tfb3V0cHV0KAogICAgICAgICAgICBbImdpdCIsICItQyIsIFJFUE9fUk9PVCwgInNob3ciLCAib3JpZ2luL21haW46dG9vbHMvZ3Mtc3ltYm9sLXN0b3JlL2dzX3N5bXN0b3JlX2VuZ2luZS5ncyJdCiAgICAgICAgKQogICAgICAgIHdpdGggb3BlbihzcmNfcGF0aCwgIndiIikgYXMgZjoKICAgICAgICAgICAgZi53cml0ZShibG9iKQogICAgZWxmX291dCA9IG9zLnBhdGguam9pbih0bXBfZGlyLCAiZ3Nfc3ltc3RvcmVfZW5naW5lLmVsZiIpCiAgICBzdWJwcm9jZXNzLnJ1bigKICAgICAgICBbU0VFRF9FTEYsICItLWRldC1jb21waWxlIiwgc3JjX3BhdGgsIGVsZl9vdXQsICItLWNsaSIsICItLW5vLWlzb2xhdGUiXSwKICAgICAgICBlbnY9eyJQQVRIIjogIi91c3IvYmluOi9iaW4ifSwKICAgICAgICBzdGRvdXQ9c3VicHJvY2Vzcy5ERVZOVUxMLAogICAgICAgIGNoZWNrPVRydWUsCiAgICApCiAgICBvcy5jaG1vZChlbGZfb3V0LCAwbzc1NSkKICAgIHJldHVybiBlbGZfb3V0CgoKZGVmIHJ1bl9jbGkoYXJncywgZW52PU5vbmUpOgogICAgbWVyZ2VkX2VudiA9IG9zLmVudmlyb24uY29weSgpCiAgICBpZiBlbnY6CiAgICAgICAgbWVyZ2VkX2Vudi51cGRhdGUoZW52KQogICAgcmV0dXJuIHN1YnByb2Nlc3MucnVuKAogICAgICAgIFtzeXMuZXhlY3V0YWJsZSwgQ0xJX1BBVEhdICsgYXJncywKICAgICAgICBlbnY9bWVyZ2VkX2VudiwKICAgICAgICBjYXB0dXJlX291dHB1dD1UcnVlLAogICAgICAgIHRleHQ9VHJ1ZSwKICAgICkKCgpkZWYgc25hcF9leHBlY3RlZF9zaXplKHRvdGFsX3N5bXMpOgogICAgcmV0dXJuIDY0ICsgMjU2MCArIHRvdGFsX3N5bXMgKiA1NiArIDE2CgoKZGVmIHRlc3RfZXhwbGljaXRfZmFsbGJhY2sodG1wX2Rpcik6CiAgICBzdG9yZSA9IG9zLnBhdGguam9pbih0bXBfZGlyLCAic3RvcmVfZmFsbGJhY2siKQogICAgbWlzc2luZ19lbnYgPSB7IkdTX1NZTVNUT1JFX0VOR0lORV9FTEYiOiBvcy5wYXRoLmpvaW4odG1wX2RpciwgImRvZXNfbm90X2V4aXN0LmVsZiIpfQoKICAgIHJfcCA9IHJ1bl9jbGkoCiAgICAgICAgWwogICAgICAgICAgICAiLS1lbmdpbmUiLCAiYXV0byIsICJwYXRjaCIsCiAgICAgICAgICAgICItLXN0b3JlIiwgc3RvcmUsCiAgICAgICAgICAgICItLXN5bS1pZCIsICIxIiwgIi0ta2luZCIsICIxIiwgIi0tbmFtZS1oYXNoIiwgIjEwMSIsCiAgICAgICAgICAgICItLWFyaXR5IiwgIjEiLCAiLS1lZmYtbWFzayIsICIxIiwgIi0tYm9keS1oYXNoIiwgIjEwMDEiLAogICAgICAgIF0sCiAgICAgICAgZW52PW1pc3NpbmdfZW52LAogICAgKQogICAgYXNzZXJ0IHJfcC5yZXR1cm5jb2RlID09IDAsIGYiZmFsbGJhY2sgcGF0Y2ggZmFpbGVkOiB7cl9wLnN0ZGVycn0iCiAgICBkcCA9IGpzb24ubG9hZHMocl9wLnN0ZG91dCkKICAgIGFzc2VydCBkcC5nZXQoImVuZ2luZSIpID09ICJweXRob25fZmFsbGJhY2siLCBkcAogICAgYXNzZXJ0ICJuYXRpdmVfZW5naW5lX21pc3NpbmciIGluIGRwLmdldCgiZmFsbGJhY2tfcmVhc29uIiwgIiIpLCBkcAoKICAgIHJfYyA9IHJ1bl9jbGkoWyItLWVuZ2luZSIsICJhdXRvIiwgImNvbXBhY3QiLCAiLS1zdG9yZSIsIHN0b3JlXSwgZW52PW1pc3NpbmdfZW52KQogICAgYXNzZXJ0IHJfYy5yZXR1cm5jb2RlID09IDAsIGYiZmFsbGJhY2sgY29tcGFjdCBmYWlsZWQ6IHtyX2Muc3RkZXJyfSIKICAgIGRjID0ganNvbi5sb2FkcyhyX2Muc3Rkb3V0KQogICAgYXNzZXJ0IGRjLmdldCgiZW5naW5lIikgPT0gInB5dGhvbl9mYWxsYmFjayIsIGRjCiAgICBhc3NlcnQgZGMuZ2V0KCJ3YWxfcm90YXRlZCIpIGlzIEZhbHNlLCBkYwogICAgYXNzZXJ0ICJuYXRpdmVfZW5naW5lX21pc3NpbmciIGluIGRjLmdldCgiZmFsbGJhY2tfcmVhc29uIiwgIiIpLCBkYwoKICAgIHJfcSA9IHJ1bl9jbGkoWyItLWVuZ2luZSIsICJhdXRvIiwgInF1ZXJ5IiwgIi0tc3RvcmUiLCBzdG9yZSwgIi0tcm9vdCJdLCBlbnY9bWlzc2luZ19lbnYpCiAgICBhc3NlcnQgcl9xLnJldHVybmNvZGUgPT0gMCwgZiJmYWxsYmFjayBxdWVyeSBmYWlsZWQ6IHtyX3Euc3RkZXJyfSIKICAgIGRxID0ganNvbi5sb2FkcyhyX3Euc3Rkb3V0KQogICAgYXNzZXJ0IGRxLmdldCgiZW5naW5lIikgPT0gInB5dGhvbl9mYWxsYmFjayIsIGRxCiAgICBhc3NlcnQgIm5hdGl2ZV9lbmdpbmVfbWlzc2luZyIgaW4gZHEuZ2V0KCJmYWxsYmFja19yZWFzb24iLCAiIiksIGRxCgogICAgcl9uID0gcnVuX2NsaShbIi0tZW5naW5lIiwgIm5hdGl2ZSIsICJxdWVyeSIsICItLXN0b3JlIiwgc3RvcmUsICItLXJvb3QiXSwgZW52PW1pc3NpbmdfZW52KQogICAgYXNzZXJ0IHJfbi5yZXR1cm5jb2RlICE9IDAsICJleHBlY3RlZCAtLWVuZ2luZSBuYXRpdmUgdG8gZmFpbCB3aGVuIEVMRiBpcyBtaXNzaW5nIgogICAgYXNzZXJ0ICJuYXRpdmUgZW5naW5lIG5vdCBmb3VuZCIgaW4gcl9uLnN0ZGVyciwgcl9uLnN0ZGVycgoKCmRlZiB0ZXN0X2NsaV9wcm90b2NvbF9hbmRfY29tcGFjdChtb2QsIGVsZiwgdG1wX2Rpcik6CiAgICBzdG9yZSA9IG9zLnBhdGguam9pbih0bXBfZGlyLCAic3RvcmVfY2xpIikKICAgIGVudiA9IHsiR1NfU1lNU1RPUkVfRU5HSU5FX0VMRiI6IGVsZn0KCiAgICAjIENMSSBwYXRjaCAtPiBxdWVyeSAtPiBjb21wYWN0IC0+IHF1ZXJ5X3Jvb3QgcGFyaXR5CiAgICByX3AgPSBydW5fY2xpKAogICAgICAgIFsKICAgICAgICAgICAgIi0tZW5naW5lIiwgImF1dG8iLCAicGF0Y2giLAogICAgICAgICAgICAiLS1zdG9yZSIsIHN0b3JlLAogICAgICAgICAgICAiLS1zeW0taWQiLCAiNyIsCiAgICAgICAgICAgICItLWtpbmQiLCAiMSIsCiAgICAgICAgICAgICItLW5hbWUtaGFzaCIsICIxMDA3IiwKICAgICAgICAgICAgIi0tYXJpdHkiLCAiMiIsCiAgICAgICAgICAgICItLWVmZi1tYXNrIiwgIjEiLAogICAgICAgICAgICAiLS1ib2R5LWhhc2giLCAiNzAwNyIsCiAgICAgICAgICAgICItLWNvbW1pdC1tb2RlIiwgImdsb2JhbCIsCiAgICAgICAgXSwKICAgICAgICBlbnY9ZW52LAogICAgKQogICAgYXNzZXJ0IHJfcC5yZXR1cm5jb2RlID09IDAsIGYiQ0xJIG5hdGl2ZSBwYXRjaCBmYWlsZWQ6IHtyX3Auc3RkZXJyfSIKICAgIGRwID0ganNvbi5sb2FkcyhyX3Auc3Rkb3V0KQogICAgYXNzZXJ0IGRwWyJlbmdpbmUiXSA9PSAibmF0aXZlIiBhbmQgZHBbImlkZW1wb3RlbnQiXSBpcyBGYWxzZSBhbmQgZHBbInN5bV9pZCJdID09IDcsIGRwCgogICAgcl9jID0gcnVuX2NsaShbIi0tZW5naW5lIiwgImF1dG8iLCAiY29tcGFjdCIsICItLXN0b3JlIiwgc3RvcmVdLCBlbnY9ZW52KQogICAgYXNzZXJ0IHJfYy5yZXR1cm5jb2RlID09IDAsIGYiQ0xJIG5hdGl2ZSBjb21wYWN0IGZhaWxlZDoge3JfYy5zdGRlcnJ9IgogICAgZGMgPSBqc29uLmxvYWRzKHJfYy5zdGRvdXQpCiAgICBhc3NlcnQgZGNbImVuZ2luZSJdID09ICJuYXRpdmUiIGFuZCBkY1sid2FsX3JvdGF0ZWQiXSBpcyBUcnVlIGFuZCBkY1sidG90YWxfc3ltcyJdID09IDEsIGRjCiAgICBhc3NlcnQgZGNbInNuYXBzaG90X2J5dGVzIl0gPT0gc25hcF9leHBlY3RlZF9zaXplKDEpLCBkYwogICAgc25hcF9wYXRoID0gb3MucGF0aC5qb2luKHN0b3JlLCAicmVmcyIsICJzbmFwc2hvdC5iaW4iKQogICAgd2FsX3BhdGggPSBvcy5wYXRoLmpvaW4oc3RvcmUsICJ0eGxvZyIsICJlbmdpbmUud2FsIikKICAgIGFzc2VydCBvcy5wYXRoLmdldHNpemUoc25hcF9wYXRoKSA9PSBzbmFwX2V4cGVjdGVkX3NpemUoMSkKICAgIGFzc2VydCBvcy5wYXRoLmdldHNpemUod2FsX3BhdGgpID09IDAKCiAgICByX3IgPSBydW5fY2xpKFsiLS1lbmdpbmUiLCAiYXV0byIsICJyZXBsYXkiLCAiLS1zdG9yZSIsIHN0b3JlXSwgZW52PWVudikKICAgIGFzc2VydCByX3IucmV0dXJuY29kZSA9PSAwLCBmIkNMSSBuYXRpdmUgcmVwbGF5IGZhaWxlZDoge3Jfci5zdGRlcnJ9IgogICAgZHIgPSBqc29uLmxvYWRzKHJfci5zdGRvdXQpCiAgICBhc3NlcnQgZHJbImVuZ2luZSJdID09ICJuYXRpdmUiIGFuZCBkclsicm9vdCJdID09IGRjWyJyb290Il0gYW5kIGRyWyJyZXBsYXllZF9yZWNvcmRzIl0gPT0gMCwgZHIKCiAgICAjIFF1ZXJ5IHN5bS9zaGFyZC9yb290IHRocm91Z2ggTmF0aXZlU2hhcmRFbmdpbmUKICAgIHdpdGggbW9kLk5hdGl2ZVNoYXJkRW5naW5lKHN0b3JlLCBlbGZfcGF0aD1lbGYpIGFzIGVuZzoKICAgICAgICByZXAgPSBlbmcucmVwbGF5KCkKICAgICAgICBhc3NlcnQgcmVwWyJyb290Il0gPT0gZGNbInJvb3QiXQogICAgICAgIHFzID0gZW5nLnF1ZXJ5X3N5bSg3KQogICAgICAgIGFzc2VydCBxc1sic3ltYm9sIl1bImJvZHlfaGFzaCJdID09IDcwMDcgYW5kIHFzWyJzeW1ib2wiXVsiYXJpdHkiXSA9PSAyLCBxcwogICAgICAgIHFzaCA9IGVuZy5xdWVyeV9zaGFyZChxc1sic2hhcmRfaWQiXSkKICAgICAgICBhc3NlcnQgcXNoWyJjb3VudCJdID09IDEgYW5kIHFzaFsic2VxIl0gPj0gMSwgcXNoCiAgICAgICAgcXIgPSBlbmcucXVlcnlfcm9vdCgpCiAgICAgICAgYXNzZXJ0IHFyWyJyb290Il0gPT0gZGNbInJvb3QiXSwgcXIKICAgICAgICAjIElkZW1wb3RlbnQgcmVwbGF5IG9mIGV4YWN0IHNhbWUgdHhfaGFzaAogICAgICAgIGlkZW0gPSBlbmcucGF0Y2goNywgMSwgMTAwNywgMiwgMSwgNzAwNywgdHhfaGFzaD1Ob25lLCBjb21taXRfbW9kZT0ic2hhcmRfaGVhZCIpCiAgICAgICAgIyBDb25mbGljdCBjaGVjayAoYmFkIGJhc2Vfc3ltX2hhc2ggLT4gRVJSIDMwNSkKICAgICAgICB0cnk6CiAgICAgICAgICAgIGVuZy5wYXRjaCg3LCAxLCAxMDA3LCAyLCAxLCA5OTk5LCBiYXNlX3N5bV9oYXNoPXFzWyJzeW1ib2wiXVsic3ltX2hhc2giXSArIDEpCiAgICAgICAgICAgIHJhaXNlIEFzc2VydGlvbkVycm9yKCJleHBlY3RlZCBFUlIgMzA1IGNvbmZsaWN0IikKICAgICAgICBleGNlcHQgbW9kLlN0b3JlRXJyb3IgYXMgZXhjOgogICAgICAgICAgICBhc3NlcnQgZXhjLmNvZGUgPT0gMzA1LCBmImV4cGVjdGVkIDMwNSwgZ290IHtleGMuY29kZX0iCgoKZGVmIHRlc3RfbXVsdGllcG9jaF9zaWdraWxsX2FuZF9zdGFsZV93YWwobW9kLCBlbGYsIHRtcF9kaXIpOgogICAgc3RvcmUgPSBvcy5wYXRoLmpvaW4odG1wX2RpciwgInN0b3JlX2Vwb2NoIikKICAgIHdpdGggbW9kLk5hdGl2ZVNoYXJkRW5naW5lKHN0b3JlLCBlbGZfcGF0aD1lbGYpIGFzIGVuZzoKICAgICAgICBmb3IgaSBpbiByYW5nZSgyMDApOgogICAgICAgICAgICBlbmcucGF0Y2goaSArIDEsIDEsIDUwMDAgKyBpLCAxLCAxLCAxMDAwMCArIGkpCiAgICAgICAgYzEgPSBlbmcuY29tcGFjdCgpCiAgICAgICAgYXNzZXJ0IGMxWyJ0b3RhbF9zeW1zIl0gPT0gMjAwIGFuZCBjMVsiZXBvY2giXSA9PSAxLCBjMQogICAgICAgIGFzc2VydCBjMVsic25hcHNob3RfYnl0ZXMiXSA9PSBzbmFwX2V4cGVjdGVkX3NpemUoMjAwKQogICAgICAgIGFzc2VydCBvcy5wYXRoLmdldHNpemUob3MucGF0aC5qb2luKHN0b3JlLCAidHhsb2ciLCAiZW5naW5lLndhbCIpKSA9PSAwCgogICAgICAgICMgQXBwbHkgNTAgZGVsdGEgcGF0Y2hlcywgdGhlbiBTSUdLSUxMIGJlZm9yZSBjbGVhbiBRVUlUCiAgICAgICAgZm9yIGkgaW4gcmFuZ2UoMjAwLCAyNTApOgogICAgICAgICAgICBlbmcucGF0Y2goaSArIDEsIDEsIDUwMDAgKyBpLCAxLCAxLCAxMDAwMCArIGkpCiAgICAgICAgZGVsdGFfcm9vdCA9IGVuZy5xdWVyeV9yb290KClbInJvb3QiXQogICAgICAgIGRlbHRhX3dhbF9ieXRlcyA9IG9wZW4ob3MucGF0aC5qb2luKHN0b3JlLCAidHhsb2ciLCAiZW5naW5lLndhbCIpLCAicmIiKS5yZWFkKCkKICAgICAgICBhc3NlcnQgbGVuKGRlbHRhX3dhbF9ieXRlcykgPiAwCiAgICAgICAgb3Mua2lsbChlbmcucHJvYy5waWQsIHNpZ25hbC5TSUdLSUxMKQogICAgICAgIGVuZy5wcm9jLndhaXQodGltZW91dD01KQoKICAgICMgUmVjb3ZlciBhZnRlciBTSUdLSUxMOiBzbmFwc2hvdCAoMjAwKSArIGRlbHRhIFdBTCAoNTApCiAgICB3aXRoIG1vZC5OYXRpdmVTaGFyZEVuZ2luZShzdG9yZSwgZWxmX3BhdGg9ZWxmKSBhcyBlbmc6CiAgICAgICAgcmVwID0gZW5nLnJlcGxheSgpCiAgICAgICAgYXNzZXJ0IHJlcFsicm9vdCJdID09IGRlbHRhX3Jvb3QsIChyZXBbInJvb3QiXSwgZGVsdGFfcm9vdCkKICAgICAgICBhc3NlcnQgcmVwWyJyZXBsYXllZF9yZWNvcmRzIl0gPT0gNTAsIHJlcAogICAgICAgIGMyID0gZW5nLmNvbXBhY3QoKQogICAgICAgIGFzc2VydCBjMlsicm9vdCJdID09IGRlbHRhX3Jvb3QgYW5kIGMyWyJlcG9jaCJdID09IDIgYW5kIGMyWyJ0b3RhbF9zeW1zIl0gPT0gMjUwLCBjMgogICAgICAgIGFzc2VydCBvcy5wYXRoLmdldHNpemUob3MucGF0aC5qb2luKHN0b3JlLCAidHhsb2ciLCAiZW5naW5lLndhbCIpKSA9PSAwCgogICAgIyBTaW11bGF0ZSBzdGFsZSB1bi1yb3RhdGVkIFdBTCBsZWZ0IGJlaGluZCBhZnRlciBlcG9jaC0yIGNvbXBhY3QKICAgIHdpdGggb3Blbihvcy5wYXRoLmpvaW4oc3RvcmUsICJ0eGxvZyIsICJlbmdpbmUud2FsIiksICJ3YiIpIGFzIGY6CiAgICAgICAgZi53cml0ZShkZWx0YV93YWxfYnl0ZXMpCgogICAgd2l0aCBtb2QuTmF0aXZlU2hhcmRFbmdpbmUoc3RvcmUsIGVsZl9wYXRoPWVsZikgYXMgZW5nOgogICAgICAgIHJlcDIgPSBlbmcucmVwbGF5KCkKICAgICAgICBhc3NlcnQgcmVwMlsicm9vdCJdID09IGRlbHRhX3Jvb3QsIChyZXAyWyJyb290Il0sIGRlbHRhX3Jvb3QpCgoKZGVmIHRlc3RfZmFpbF9jbG9zZWRfY29ycnVwdGlvbihtb2QsIGVsZiwgdG1wX2Rpcik6CiAgICBzdG9yZSA9IG9zLnBhdGguam9pbih0bXBfZGlyLCAic3RvcmVfY29ycnVwdCIpCiAgICB3aXRoIG1vZC5OYXRpdmVTaGFyZEVuZ2luZShzdG9yZSwgZWxmX3BhdGg9ZWxmKSBhcyBlbmc6CiAgICAgICAgZm9yIGkgaW4gcmFuZ2UoMzIpOgogICAgICAgICAgICBlbmcucGF0Y2goaSArIDEsIDEsIDIwMDAgKyBpLCAxLCAxLCAzMDAwICsgaSkKICAgICAgICBjID0gZW5nLmNvbXBhY3QoKQogICAgICAgIHJvb3QgPSBjWyJyb290Il0KICAgICAgICBlbmcucGF0Y2goMzMsIDEsIDIwMzIsIDEsIDEsIDMwMzIpCgogICAgc25hcF9wYXRoID0gb3MucGF0aC5qb2luKHN0b3JlLCAicmVmcyIsICJzbmFwc2hvdC5iaW4iKQogICAgd2FsX3BhdGggPSBvcy5wYXRoLmpvaW4oc3RvcmUsICJ0eGxvZyIsICJlbmdpbmUud2FsIikKICAgIG9yaWdfc25hcCA9IG9wZW4oc25hcF9wYXRoLCAicmIiKS5yZWFkKCkKICAgIG9yaWdfd2FsID0gb3Blbih3YWxfcGF0aCwgInJiIikucmVhZCgpCgogICAgZGVmIGV4cGVjdF8zMTMobmFtZSk6CiAgICAgICAgd2l0aCBtb2QuTmF0aXZlU2hhcmRFbmdpbmUoc3RvcmUsIGVsZl9wYXRoPWVsZikgYXMgZW5nOgogICAgICAgICAgICB0cnk6CiAgICAgICAgICAgICAgICBlbmcucmVwbGF5KCkKICAgICAgICAgICAgICAgIHJhaXNlIEFzc2VydGlvbkVycm9yKGYie25hbWV9OiBleHBlY3RlZCBFUlIgMzEzIikKICAgICAgICAgICAgZXhjZXB0IG1vZC5TdG9yZUVycm9yIGFzIGV4YzoKICAgICAgICAgICAgICAgIGFzc2VydCBleGMuY29kZSA9PSAzMTMsIGYie25hbWV9OiBleHBlY3RlZCAzMTMsIGdvdCB7ZXhjLmNvZGV9IgoKICAgICMgMS4gVHJ1bmNhdGVkIHNuYXBzaG90CiAgICB3aXRoIG9wZW4oc25hcF9wYXRoLCAid2IiKSBhcyBmOgogICAgICAgIGYud3JpdGUob3JpZ19zbmFwWzotMTBdKQogICAgZXhwZWN0XzMxMygidHJ1bmNhdGVkX3NuYXAiKQoKICAgICMgMi4gRmxpcHBlZCBieXRlIGluIHNuYXBzaG90IGhlYWRlcgogICAgYmFkID0gYnl0ZWFycmF5KG9yaWdfc25hcCkKICAgIGJhZFs0XSBePSAweEZGCiAgICB3aXRoIG9wZW4oc25hcF9wYXRoLCAid2IiKSBhcyBmOgogICAgICAgIGYud3JpdGUoYmFkKQogICAgZXhwZWN0XzMxMygiYmFkX3NuYXBfaGVhZGVyIikKCiAgICAjIDMuIEZsaXBwZWQgYnl0ZSBpbiBzbmFwc2hvdCBwYXlsb2FkCiAgICBiYWQgPSBieXRlYXJyYXkob3JpZ19zbmFwKQogICAgYmFkWzY0ICsgMTBdIF49IDB4MDEKICAgIHdpdGggb3BlbihzbmFwX3BhdGgsICJ3YiIpIGFzIGY6CiAgICAgICAgZi53cml0ZShiYWQpCiAgICBleHBlY3RfMzEzKCJiYWRfc25hcF9wYXlsb2FkIikKCiAgICAjIDQuIEZsaXBwZWQgYnl0ZSBpbiBzbmFwc2hvdCB0cmFpbGVyCiAgICBiYWQgPSBieXRlYXJyYXkob3JpZ19zbmFwKQogICAgYmFkWy0yXSBePSAweDU1CiAgICB3aXRoIG9wZW4oc25hcF9wYXRoLCAid2IiKSBhcyBmOgogICAgICAgIGYud3JpdGUoYmFkKQogICAgZXhwZWN0XzMxMygiYmFkX3NuYXBfdHJhaWxlciIpCgogICAgIyBSZXN0b3JlIHZhbGlkIHNuYXBzaG90LCBjb3JydXB0IGRlbHRhIFdBTAogICAgd2l0aCBvcGVuKHNuYXBfcGF0aCwgIndiIikgYXMgZjoKICAgICAgICBmLndyaXRlKG9yaWdfc25hcCkKICAgIHdpdGggb3Blbih3YWxfcGF0aCwgIndiIikgYXMgZjoKICAgICAgICBmLndyaXRlKG9yaWdfd2FsWzotNV0gKyBiIjk5OTlcbiIpCiAgICBleHBlY3RfMzEzKCJjb3JydXB0X2RlbHRhX3dhbCIpCgogICAgIyBSZXN0b3JlIGJvdGggLT4gbXVzdCByZWNvdmVyIGNsZWFubHkKICAgIHdpdGggb3Blbih3YWxfcGF0aCwgIndiIikgYXMgZjoKICAgICAgICBmLndyaXRlKG9yaWdfd2FsKQogICAgd2l0aCBtb2QuTmF0aXZlU2hhcmRFbmdpbmUoc3RvcmUsIGVsZl9wYXRoPWVsZikgYXMgZW5nOgogICAgICAgIHJlcCA9IGVuZy5yZXBsYXkoKQogICAgICAgIGFzc2VydCByZXBbInJlcGxheWVkX3JlY29yZHMiXSA9PSAxCiAgICAgICAgYXNzZXJ0IHJlcFsicm9vdCJdICE9IHJvb3QgICMgZGVsdGEgY2hhbmdlZCByb290CgoKZGVmIHRlc3Rfc3RyZWFtX292ZXJfMm1pYl9hbmRfc3BlZWR1cChtb2QsIGVsZiwgdG1wX2Rpcik6CiAgICAjIEEuID4gMiBNaUIgc3RyZWFtaW5nIFdBTCBidWlsdCBkaXJlY3RseSBpbiB2YWxpZCBjaGFpbmVkIGZvcm1hdCAodGFrZXMgPDAuMXMgdG8gd3JpdGUpCiAgICBzdG9yZV9iaWcgPSBvcy5wYXRoLmpvaW4odG1wX2RpciwgInN0b3JlX3N0cmVhbSIpCiAgICBvcy5tYWtlZGlycyhvcy5wYXRoLmpvaW4oc3RvcmVfYmlnLCAidHhsb2ciKSwgZXhpc3Rfb2s9VHJ1ZSkKICAgIG9zLm1ha2VkaXJzKG9zLnBhdGguam9pbihzdG9yZV9iaWcsICJyZWZzIiksIGV4aXN0X29rPVRydWUpCiAgICB3YWxfcGF0aCA9IG9zLnBhdGguam9pbihzdG9yZV9iaWcsICJ0eGxvZyIsICJlbmdpbmUud2FsIikKICAgIHdpdGggbW9kLk5hdGl2ZVNoYXJkRW5naW5lKHN0b3JlX2JpZywgZWxmX3BhdGg9ZWxmKSBhcyBlbmc6CiAgICAgICAgcDAgPSBlbmcucGF0Y2goMSwgMSwgMTAxLCAxLCAxLCAxMDAxKQogICAgICAgIHNpZCA9IHAwWyJzaGFyZF9pZCJdCiAgICAgICAgYmFzZV9zcm9vdCA9IHAwWyJzaGFyZF9yb290Il0KICAgICAgICBiYXNlX3N5bV9oID0gcDBbInN5bV9oYXNoIl0KICAgICAgICBleHBlY3RlZF9yb290ID0gZW5nLnF1ZXJ5X3Jvb3QoKVsicm9vdCJdCiAgICAjIEFwcGVuZCB2YWxpZCBjaGFpbmVkIHJlY29yZHMgZm9yIHRoZSBzYW1lIHN5bWJvbCAoc3ltX2lkPTEpIHdpdGggaWRlbnRpY2FsIHN5bV9oYXNoLAogICAgIyBrZWVwaW5nIHNoYXJkX3Jvb3QgYW5kIGdsb2JhbF9yb290IGV4YWN0IHdoaWxlIGdyb3dpbmcgdHhsb2cvZW5naW5lLndhbCA+IDIuMiBNaUIuCiAgICBsaW5lcyA9IFtdCiAgICBzZXEgPSAxCiAgICB0b3RhbF9ieXRlcyA9IG9zLnBhdGguZ2V0c2l6ZSh3YWxfcGF0aCkKICAgIHdoaWxlIHRvdGFsX2J5dGVzIDwgMl8yMDBfMDAwOgogICAgICAgIHNlcSArPSAxCiAgICAgICAgdHhfaCA9IG1vZC5taXhfc3RlcChtb2QubWl4X3N0ZXAoMTk5MzcsIHNlcSksIGJhc2Vfc3ltX2gpCiAgICAgICAgdHhfaCA9IDEgaWYgdHhfaCA9PSAwIGVsc2UgdHhfaAogICAgICAgIGgxID0gbW9kLm1peF9zdGVwKDMzNDIxNDQ1OSwgc2lkKQogICAgICAgIGgyID0gbW9kLm1peF9zdGVwKGgxLCBzZXEpCiAgICAgICAgaDMgPSBtb2QubWl4X3N0ZXAoaDIsIHR4X2gpCiAgICAgICAgY2hhaW4gPSBtb2QubWl4X3N0ZXAoaDMsIGJhc2Vfc3Jvb3QpCiAgICAgICAgY2hhaW4gPSAxIGlmIGNoYWluID09IDAgZWxzZSBjaGFpbgogICAgICAgIHJlYyA9IGYie3NpZH0ge3NlcX0gMSAxIDEwMSAxIDEgMTAwMSB7YmFzZV9zeW1faH0ge3R4X2h9IHtiYXNlX3Nyb290fSB7Y2hhaW59XG4iCiAgICAgICAgbGluZXMuYXBwZW5kKHJlYykKICAgICAgICB0b3RhbF9ieXRlcyArPSBsZW4ocmVjKQogICAgd2l0aCBvcGVuKHdhbF9wYXRoLCAiYSIsIGVuY29kaW5nPSJhc2NpaSIpIGFzIGY6CiAgICAgICAgZi53cml0ZWxpbmVzKGxpbmVzKQogICAgYmlnX3dhbF9zaXplID0gb3MucGF0aC5nZXRzaXplKHdhbF9wYXRoKQogICAgYXNzZXJ0IGJpZ193YWxfc2l6ZSA+IDJfMDk3XzE1MCwgYmlnX3dhbF9zaXplCgogICAgd2l0aCBtb2QuTmF0aXZlU2hhcmRFbmdpbmUoc3RvcmVfYmlnLCBlbGZfcGF0aD1lbGYpIGFzIGVuZzoKICAgICAgICB0MCA9IHRpbWUucGVyZl9jb3VudGVyKCkKICAgICAgICByZXAgPSBlbmcucmVwbGF5KCkKICAgICAgICBzdHJlYW1fbXMgPSAodGltZS5wZXJmX2NvdW50ZXIoKSAtIHQwKSAqIDEwMDAuMAogICAgICAgIGFzc2VydCByZXBbInJvb3QiXSA9PSBleHBlY3RlZF9yb290LCAocmVwWyJyb290Il0sIGV4cGVjdGVkX3Jvb3QpCiAgICAgICAgYXNzZXJ0IHJlcFsicmVwbGF5ZWRfcmVjb3JkcyJdID09IHNlcSwgKHJlcFsicmVwbGF5ZWRfcmVjb3JkcyJdLCBzZXEpCgogICAgIyBCLiBDb21wYWN0IHZzIGZ1bGwgcmVwbGF5IHNwZWVkdXAgKyBleGFjdCBwYXJpdHkgb24gTj0xMDAwCiAgICBzdG9yZV9iZW5jaCA9IG9zLnBhdGguam9pbih0bXBfZGlyLCAic3RvcmVfYmVuY2giKQogICAgd2l0aCBtb2QuTmF0aXZlU2hhcmRFbmdpbmUoc3RvcmVfYmVuY2gsIGVsZl9wYXRoPWVsZikgYXMgZW5nOgogICAgICAgIGZvciBpIGluIHJhbmdlKDEwMDApOgogICAgICAgICAgICBlbmcucGF0Y2goaSArIDEsIDEsIDgwMDAgKyBpLCAxLCAxLCA5MDAwICsgaSkKICAgICAgICBiZW5jaF9yb290ID0gZW5nLnF1ZXJ5X3Jvb3QoKVsicm9vdCJdCgogICAgd2l0aCBtb2QuTmF0aXZlU2hhcmRFbmdpbmUoc3RvcmVfYmVuY2gsIGVsZl9wYXRoPWVsZikgYXMgZW5nOgogICAgICAgIHQwID0gdGltZS5wZXJmX2NvdW50ZXIoKQogICAgICAgIHJlcF9mdWxsID0gZW5nLnJlcGxheSgpCiAgICAgICAgZnVsbF9tcyA9ICh0aW1lLnBlcmZfY291bnRlcigpIC0gdDApICogMTAwMC4wCiAgICAgICAgYXNzZXJ0IHJlcF9mdWxsWyJyb290Il0gPT0gYmVuY2hfcm9vdAogICAgICAgIGVuZy5jb21wYWN0KCkKCiAgICB3aXRoIG1vZC5OYXRpdmVTaGFyZEVuZ2luZShzdG9yZV9iZW5jaCwgZWxmX3BhdGg9ZWxmKSBhcyBlbmc6CiAgICAgICAgdDAgPSB0aW1lLnBlcmZfY291bnRlcigpCiAgICAgICAgcmVwX3NuYXAgPSBlbmcucmVwbGF5KCkKICAgICAgICBzbmFwX21zID0gKHRpbWUucGVyZl9jb3VudGVyKCkgLSB0MCkgKiAxMDAwLjAKICAgICAgICBhc3NlcnQgcmVwX3NuYXBbInJvb3QiXSA9PSBiZW5jaF9yb290CgogICAgc3BlZWR1cCA9IGZ1bGxfbXMgLyBtYXgoc25hcF9tcywgMC4wMDEpCiAgICBhc3NlcnQgc25hcF9tcyA8IGZ1bGxfbXMsIGYiZXhwZWN0ZWQgc25hcHNob3QgcmVwbGF5IGZhc3RlciB0aGFuIGZ1bGw6IHtzbmFwX21zOi4xZn0gdnMge2Z1bGxfbXM6LjFmfSIKICAgIHJldHVybiBiaWdfd2FsX3NpemUsIHN0cmVhbV9tcywgZnVsbF9tcywgc25hcF9tcywgc3BlZWR1cAoKCmRlZiBtYWluKCk6CiAgICBtb2QgPSBsb2FkX2NsaV9tb2R1bGUoKQogICAgd2l0aCB0ZW1wZmlsZS5UZW1wb3JhcnlEaXJlY3RvcnkocHJlZml4PSJnc19zeW1zdG9yZV9jaV8iKSBhcyB0bXBfZGlyOgogICAgICAgIGVsZiA9IGVuc3VyZV9lbmdpbmVfZWxmKHRtcF9kaXIpCiAgICAgICAgdGVzdF9leHBsaWNpdF9mYWxsYmFjayh0bXBfZGlyKQogICAgICAgIHRlc3RfY2xpX3Byb3RvY29sX2FuZF9jb21wYWN0KG1vZCwgZWxmLCB0bXBfZGlyKQogICAgICAgIHRlc3RfbXVsdGllcG9jaF9zaWdraWxsX2FuZF9zdGFsZV93YWwobW9kLCBlbGYsIHRtcF9kaXIpCiAgICAgICAgdGVzdF9mYWlsX2Nsb3NlZF9jb3JydXB0aW9uKG1vZCwgZWxmLCB0bXBfZGlyKQogICAgICAgIGJpZ193YWwsIHN0cmVhbV9tcywgZnVsbF9tcywgc25hcF9tcywgc3BlZWR1cCA9IHRlc3Rfc3RyZWFtX292ZXJfMm1pYl9hbmRfc3BlZWR1cChtb2QsIGVsZiwgdG1wX2RpcikKICAgIHByaW50KAogICAgICAgIGYiU1lNU1RPUkVfU05BUFNIT1RfQ0k9UEFTUyBzdHJlYW1fd2FsX2J5dGVzPXtiaWdfd2FsfSBzdHJlYW1fbXM9e3N0cmVhbV9tczouMWZ9ICIKICAgICAgICBmImZ1bGxfMWtfbXM9e2Z1bGxfbXM6LjFmfSBzbmFwXzFrX21zPXtzbmFwX21zOi4xZn0gc3BlZWR1cD17c3BlZWR1cDouMmZ9eCIKICAgICkKICAgIHJldHVybiAwCgoKaWYgX19uYW1lX18gPT0gIl9fbWFpbl9fIjoKICAgIHN5cy5leGl0KG1haW4oKSkK\\\',\\n        \\\'--bench-p3\\\': \\\'IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwoiIiJMaXZlIG11bHRpLXByb2Nlc3MgYmVuY2htYXJrIGhhcm5lc3MgZm9yIFBoYXNlIDMgc3ltYm9sLW5hdGl2ZSBNZXJrbGUtREFHIHN0b3JlLgoKRXhlcmNpc2VzIDEwMCBhbmQgMSwwMDAgY29uY3VycmVudCBgZ3MgcXVlcnlgIC8gYGdzIHBhdGNoYCBvcGVyYXRpb25zIGFnYWluc3QgYSByZWFsCnRlbXBvcmFyeSBgLmdzLXN0b3JlL2AgZGlyZWN0b3J5IG9uIGRpc2sgKGAvdG1wL2dzX3N0b3JlX2JlbmNoXypgLCByZW1vdmVkIGluIGZpbmFsbHk6KS4KClVzZXMgYSA2NC1zaGFyZCBjb250ZW50LWFkZHJlc3NlZCBNZXJrbGUtREFHIGxheW91dCBzbyBlYWNoIHNpbmdsZS1zeW1ib2wgcGF0Y2ggb25seQpyZXdyaXRlcyBvbmUgc21hbGwgaW1tdXRhYmxlIHNoYXJkIG9iamVjdCBwbHVzIHRoZSBmaXhlZC1zaXplIHJvb3QgREFHIG9iamVjdCB1bmRlcgpgbG9ja3MvY2FzLmxvY2tgLCBrZWVwaW5nIGxvY2sgaG9sZCB0aW1lIHN1Yi1taWxsaXNlY29uZCBldmVuIGF0IDEsMDAwIHN5bWJvbHMuCgpWYWxpZGF0ZXM6Ci0gTWVya2xlLURBRyBpbnRlZ3JpdHkgKHJlZnMvbWFpbiAtPiBkYWcgLT4gc2hhcmQgLT4gc3ltIFNIQS0yNTYgKyByZWNvbXB1dGVkIHJvb3QpCi0gWmVybyBtYW51YWwgbWFuaWZlc3RzIGluc2lkZSBgLmdzLXN0b3JlL2AKLSBDb21tdXRhdGl2aXR5IGZvciBkaXNqb2ludCBzeW1ib2wgcGF0Y2hlcyAoaWRlbnRpY2FsIGZpbmFsIE1lcmtsZSByb290IGluIHR3byBvcmRlcnMpCi0gSWRlbXBvdGVuY3kgKHNhbWUgc3ltYm9sLCBzYW1lIG5ldyBoYXNoIGNvbnZlcmdlcyB3aXRob3V0IGNvbmZsaWN0KQotIEZhaWwtY2xvc2VkIGJsb2NraW5nIG9mIHN0YWxlIENBUyAoMzA0KSBhbmQgZGl2ZXJnZW50IHNhbWUtYmFzZSAoMzA1KSB3cml0ZXMKLSBSZWFsIGRpc2sgKyBmY250bC5mbG9jayBsYXRlbmN5IChwNTAgLyBwOTUgLyBwOTkpIGFnYWluc3QgdGhlIDw1MCBtcyBwOTUgdGFyZ2V0CiIiIgoKaW1wb3J0IGNvbmN1cnJlbnQuZnV0dXJlcwppbXBvcnQgZmNudGwKaW1wb3J0IGhhc2hsaWIKaW1wb3J0IGpzb24KaW1wb3J0IG9zCmltcG9ydCByYW5kb20KaW1wb3J0IHNodXRpbAppbXBvcnQgdGVtcGZpbGUKaW1wb3J0IHRpbWUKCkhBU0hfTU9EID0gMjE0NzQ4MzY0NwpIQVNIX01VTCA9IDY1NTk5ClNIQVJEX0NPVU5UID0gNjQKCkVSUl9PSyA9IDAKRVJSX1NUQUxFX0NBUyA9IDMwNApFUlJfQ09ORkxJQ1RfRElWRVJHRU5UID0gMzA1CgpQOTVfVEFSR0VUX01TID0gNTAuMAoKCmRlZiBtaXhfc3RlcChhY2MsIHZhbCk6CiAgICByZXR1cm4gKCgoYWNjICUgSEFTSF9NT0QpICogSEFTSF9NVUwpICsgKHZhbCAlIEhBU0hfTU9EKSArIDE3KSAlIEhBU0hfTU9ECgoKZGVmIGhhc2hfc3ltYm9sKGtpbmQsIG5hbWVfaGFzaCwgYXJpdHksIGVmZl9tYXNrLCBib2R5X2hhc2gpOgogICAgaCA9IDIxNjYxMzYyNgogICAgZm9yIHYgaW4gKGtpbmQsIG5hbWVfaGFzaCwgYXJpdHksIGVmZl9tYXNrLCBib2R5X2hhc2gpOgogICAgICAgIGggPSBtaXhfc3RlcChoLCB2KQogICAgcmV0dXJuIDEgaWYgaCA9PSAwIGVsc2UgaAoKCmRlZiBjb21iaW5lX3BhaXIoYSwgYik6CiAgICBhICU9IEhBU0hfTU9ECiAgICBiICU9IEhBU0hfTU9ECiAgICBsbywgaGkgPSAoYSwgYikgaWYgYSA8PSBiIGVsc2UgKGIsIGEpCiAgICBoID0gbWl4X3N0ZXAobWl4X3N0ZXAoOTExMzgyMzIzLCBsbyksIGhpKQogICAgcmV0dXJuIDEgaWYgaCA9PSAwIGVsc2UgaAoKCmRlZiBmb2xkX21lcmtsZV9saXN0KHZhbHVlcyk6CiAgICBpZiBub3QgdmFsdWVzOgogICAgICAgIHJldHVybiAxCiAgICBub2RlcyA9IGxpc3QodmFsdWVzKQogICAgd2hpbGUgbGVuKG5vZGVzKSA+IDE6CiAgICAgICAgbnh0ID0gW10KICAgICAgICBmb3IgaSBpbiByYW5nZSgwLCBsZW4obm9kZXMpLCAyKToKICAgICAgICAgICAgaWYgaSArIDEgPCBsZW4obm9kZXMpOgogICAgICAgICAgICAgICAgbnh0LmFwcGVuZChjb21iaW5lX3BhaXIobm9kZXNbaV0sIG5vZGVzW2kgKyAxXSkpCiAgICAgICAgICAgIGVsc2U6CiAgICAgICAgICAgICAgICBueHQuYXBwZW5kKG5vZGVzW2ldKQogICAgICAgIG5vZGVzID0gbnh0CiAgICByZXR1cm4gbm9kZXNbMF0KCgpkZWYgc2hhcmRfbWVya2xlX2hhc2goc3ltX21hcCk6CiAgICBpZiBub3Qgc3ltX21hcDoKICAgICAgICByZXR1cm4gMQogICAgbm9kZXMgPSBbY29tYmluZV9wYWlyKGludChrKSwgaW50KHYpKSBmb3IgaywgdiBpbiBzb3J0ZWQoc3ltX21hcC5pdGVtcygpLCBrZXk9bGFtYmRhIGt2OiBpbnQoa3ZbMF0pKV0KICAgIHJldHVybiBmb2xkX21lcmtsZV9saXN0KG5vZGVzKQoKCmRlZiByb290X2Zyb21fc2hhcmRfaGFzaGVzKHNoYXJkX2hhc2hlcyk6CiAgICByZXR1cm4gZm9sZF9tZXJrbGVfbGlzdChbaW50KHNoYXJkX2hhc2hlc1tpXSkgZm9yIGkgaW4gcmFuZ2UoU0hBUkRfQ09VTlQpXSkKCgpkZWYgc2hhcmRfaWR4KHN5bV9pZCk6CiAgICByZXR1cm4gaW50KHN5bV9pZCkgJSBTSEFSRF9DT1VOVAoKCmRlZiBzaGEyNTZfaGV4KGRhdGFfYnl0ZXMpOgogICAgcmV0dXJuIGhhc2hsaWIuc2hhMjU2KGRhdGFfYnl0ZXMpLmhleGRpZ2VzdCgpCgoKZGVmIF9vYmpfcGF0aChzdG9yZV9yb290LCBraW5kLCBkaWdlc3QpOgogICAgcmV0dXJuIG9zLnBhdGguam9pbihzdG9yZV9yb290LCAib2JqZWN0cyIsIGtpbmQsIGRpZ2VzdFs6Ml0sIGRpZ2VzdCkKCgpkZWYgX3dyaXRlX29ial9pZl9taXNzaW5nKHN0b3JlX3Jvb3QsIGtpbmQsIG9ial9kaWN0KToKICAgIHJhdyA9IGpzb24uZHVtcHMob2JqX2RpY3QsIHNvcnRfa2V5cz1UcnVlLCBzZXBhcmF0b3JzPSgiLCIsICI6IikpLmVuY29kZSgidXRmLTgiKQogICAgZGlnZXN0ID0gc2hhMjU2X2hleChyYXcpCiAgICBkc3QgPSBfb2JqX3BhdGgoc3RvcmVfcm9vdCwga2luZCwgZGlnZXN0KQogICAgaWYgbm90IG9zLnBhdGguZXhpc3RzKGRzdCk6CiAgICAgICAgb3MubWFrZWRpcnMob3MucGF0aC5kaXJuYW1lKGRzdCksIGV4aXN0X29rPVRydWUpCiAgICAgICAgdG1wID0gZiJ7ZHN0fS50bXAue29zLmdldHBpZCgpfS57dGltZS5tb25vdG9uaWNfbnMoKX0iCiAgICAgICAgd2l0aCBvcGVuKHRtcCwgIndiIikgYXMgZjoKICAgICAgICAgICAgZi53cml0ZShyYXcpCiAgICAgICAgb3MucmVwbGFjZSh0bXAsIGRzdCkKICAgIHJldHVybiBkaWdlc3QKCgpkZWYgX3JlYWRfb2JqKHN0b3JlX3Jvb3QsIGtpbmQsIGRpZ2VzdCk6CiAgICBwYXRoID0gX29ial9wYXRoKHN0b3JlX3Jvb3QsIGtpbmQsIGRpZ2VzdCkKICAgIHdpdGggb3BlbihwYXRoLCAicmIiKSBhcyBmOgogICAgICAgIHJhdyA9IGYucmVhZCgpCiAgICBhY3R1YWwgPSBzaGEyNTZfaGV4KHJhdykKICAgIGlmIGFjdHVhbCAhPSBkaWdlc3Q6CiAgICAgICAgcmFpc2UgQXNzZXJ0aW9uRXJyb3IoZiJPYmplY3QgaGFzaCBtaXNtYXRjaCBmb3Ige2tpbmR9L3tkaWdlc3R9OiBnb3Qge2FjdHVhbH0iKQogICAgcmV0dXJuIGpzb24ubG9hZHMocmF3LmRlY29kZSgidXRmLTgiKSkKCgpkZWYgX3JlYWRfcmVmX21haW4oc3RvcmVfcm9vdCk6CiAgICByZWZfcGF0aCA9IG9zLnBhdGguam9pbihzdG9yZV9yb290LCAicmVmcyIsICJtYWluIikKICAgIHdpdGggb3BlbihyZWZfcGF0aCwgInIiLCBlbmNvZGluZz0idXRmLTgiKSBhcyBmOgogICAgICAgIHJldHVybiBmLnJlYWQoKS5zdHJpcCgpCgoKZGVmIF93cml0ZV9yZWZfbWFpbl9hdG9taWMoc3RvcmVfcm9vdCwgZGFnX2RpZ2VzdCk6CiAgICByZWZfcGF0aCA9IG9zLnBhdGguam9pbihzdG9yZV9yb290LCAicmVmcyIsICJtYWluIikKICAgIHRtcCA9IGYie3JlZl9wYXRofS50bXAue29zLmdldHBpZCgpfS57dGltZS5tb25vdG9uaWNfbnMoKX0iCiAgICB3aXRoIG9wZW4odG1wLCAidyIsIGVuY29kaW5nPSJ1dGYtOCIpIGFzIGY6CiAgICAgICAgZi53cml0ZShkYWdfZGlnZXN0ICsgIlxuIikKICAgIG9zLnJlcGxhY2UodG1wLCByZWZfcGF0aCkKCgpkZWYgaW5pdF9zdG9yZShzdG9yZV9yb290LCBiYXNlX3N5bWJvbHMpOgogICAgZm9yIHN1YiBpbiAoIm9iamVjdHMvc3ltIiwgIm9iamVjdHMvZWRnZSIsICJvYmplY3RzL3NoYXJkIiwgIm9iamVjdHMvZGFnIiwgInR4bG9nIiwgInJlZnMiLCAibG9ja3MiKToKICAgICAgICBvcy5tYWtlZGlycyhvcy5wYXRoLmpvaW4oc3RvcmVfcm9vdCwgc3ViKSwgZXhpc3Rfb2s9VHJ1ZSkKICAgIGxvY2tfcGF0aCA9IG9zLnBhdGguam9pbihzdG9yZV9yb290LCAibG9ja3MiLCAiY2FzLmxvY2siKQogICAgd2l0aCBvcGVuKGxvY2tfcGF0aCwgImErIiwgZW5jb2Rpbmc9InV0Zi04Iik6CiAgICAgICAgcGFzcwoKICAgIGJ1Y2tldHMgPSBbe30gZm9yIF8gaW4gcmFuZ2UoU0hBUkRfQ09VTlQpXQogICAgYnVja2V0X29ianMgPSBbe30gZm9yIF8gaW4gcmFuZ2UoU0hBUkRfQ09VTlQpXQogICAgZm9yIHN5bV9pZCwgc3ltX2ggaW4gc29ydGVkKGJhc2Vfc3ltYm9scy5pdGVtcygpKToKICAgICAgICBzX2lkeCA9IHNoYXJkX2lkeChzeW1faWQpCiAgICAgICAgc3ltX2RpZ2VzdCA9IF93cml0ZV9vYmpfaWZfbWlzc2luZygKICAgICAgICAgICAgc3RvcmVfcm9vdCwKICAgICAgICAgICAgInN5bSIsCiAgICAgICAgICAgIHsKICAgICAgICAgICAgICAgICJzeW1faWQiOiBzeW1faWQsCiAgICAgICAgICAgICAgICAia2luZCI6IDEsCiAgICAgICAgICAgICAgICAiYXJpdHkiOiAyLAogICAgICAgICAgICAgICAgImVmZl9tYXNrIjogMSwKICAgICAgICAgICAgICAgICJzeW1faGFzaCI6IHN5bV9oLAogICAgICAgICAgICB9LAogICAgICAgICkKICAgICAgICBrZXkgPSBzdHIoc3ltX2lkKQogICAgICAgIGJ1Y2tldHNbc19pZHhdW2tleV0gPSBzeW1faAogICAgICAgIGJ1Y2tldF9vYmpzW3NfaWR4XVtrZXldID0gc3ltX2RpZ2VzdAoKICAgIHNoYXJkX2RpZ2VzdHMgPSBbXQogICAgc2hhcmRfaGFzaGVzID0gW10KICAgIGZvciBpIGluIHJhbmdlKFNIQVJEX0NPVU5UKToKICAgICAgICBzaCA9IHNoYXJkX21lcmtsZV9oYXNoKGJ1Y2tldHNbaV0pCiAgICAgICAgc2QgPSBfd3JpdGVfb2JqX2lmX21pc3NpbmcoCiAgICAgICAgICAgIHN0b3JlX3Jvb3QsCiAgICAgICAgICAgICJzaGFyZCIsCiAgICAgICAgICAgIHsKICAgICAgICAgICAgICAgICJzaGFyZCI6IGksCiAgICAgICAgICAgICAgICAibWVya2xlX2hhc2giOiBzaCwKICAgICAgICAgICAgICAgICJzeW1ib2xzIjogYnVja2V0c1tpXSwKICAgICAgICAgICAgICAgICJzeW1fb2JqcyI6IGJ1Y2tldF9vYmpzW2ldLAogICAgICAgICAgICAgICAgImxhc3RfYmFzZSI6IHt9LAogICAgICAgICAgICB9LAogICAgICAgICkKICAgICAgICBzaGFyZF9kaWdlc3RzLmFwcGVuZChzZCkKICAgICAgICBzaGFyZF9oYXNoZXMuYXBwZW5kKHNoKQoKICAgIHJvb3RfaGFzaCA9IHJvb3RfZnJvbV9zaGFyZF9oYXNoZXMoc2hhcmRfaGFzaGVzKQogICAgZGFnX2RpZ2VzdCA9IF93cml0ZV9vYmpfaWZfbWlzc2luZygKICAgICAgICBzdG9yZV9yb290LAogICAgICAgICJkYWciLAogICAgICAgIHsKICAgICAgICAgICAgInBhcmVudF9kYWciOiAiIiwKICAgICAgICAgICAgInNlcSI6IDAsCiAgICAgICAgICAgICJtZXJrbGVfcm9vdCI6IHJvb3RfaGFzaCwKICAgICAgICAgICAgInNoYXJkcyI6IHNoYXJkX2RpZ2VzdHMsCiAgICAgICAgICAgICJzaGFyZF9oYXNoZXMiOiBzaGFyZF9oYXNoZXMsCiAgICAgICAgICAgICJ0eF9pZCI6ICJnZW5lc2lzIiwKICAgICAgICB9LAogICAgKQogICAgX3dyaXRlX3JlZl9tYWluX2F0b21pYyhzdG9yZV9yb290LCBkYWdfZGlnZXN0KQogICAgcmV0dXJuIGRhZ19kaWdlc3QsIHJvb3RfaGFzaAoKCmRlZiBnc19xdWVyeV9vcChzdG9yZV9yb290LCBzeW1faWQpOgogICAgIiIiTG9jay1mcmVlIHJlYWQgb2YgcmVmcy9tYWluIC0+IGRhZyAtPiBzaGFyZCAtPiBzeW0gb2JqZWN0LiIiIgogICAgdDAgPSB0aW1lLnBlcmZfY291bnRlcigpCiAgICBkYWdfZGlnZXN0ID0gX3JlYWRfcmVmX21haW4oc3RvcmVfcm9vdCkKICAgIGRhZyA9IF9yZWFkX29iaihzdG9yZV9yb290LCAiZGFnIiwgZGFnX2RpZ2VzdCkKICAgIHNfaWR4ID0gc2hhcmRfaWR4KHN5bV9pZCkKICAgIHNoYXJkID0gX3JlYWRfb2JqKHN0b3JlX3Jvb3QsICJzaGFyZCIsIGRhZ1sic2hhcmRzIl1bc19pZHhdKQogICAgc3ltX2RpZ2VzdCA9IHNoYXJkWyJzeW1fb2JqcyJdLmdldChzdHIoc3ltX2lkKSkKICAgIHN5bV9vYmogPSBfcmVhZF9vYmooc3RvcmVfcm9vdCwgInN5bSIsIHN5bV9kaWdlc3QpIGlmIHN5bV9kaWdlc3QgZWxzZSBOb25lCiAgICBsYXRfbXMgPSAodGltZS5wZXJmX2NvdW50ZXIoKSAtIHQwKSAqIDEwMDAuMAogICAgcmV0dXJuIHsKICAgICAgICAib3AiOiAicXVlcnkiLAogICAgICAgICJyYyI6IEVSUl9PSyBpZiBzeW1fb2JqIGlzIG5vdCBOb25lIGVsc2UgRVJSX1NUQUxFX0NBUywKICAgICAgICAic3ltX2lkIjogc3ltX2lkLAogICAgICAgICJzeW1faGFzaCI6IHN5bV9vYmpbInN5bV9oYXNoIl0gaWYgc3ltX29iaiBlbHNlIDAsCiAgICAgICAgImxhdF9tcyI6IGxhdF9tcywKICAgIH0KCgpkZWYgZ3NfcGF0Y2hfb3Aoc3RvcmVfcm9vdCwgc3ltX2lkLCBleHBlY3RfaGFzaCwgbmV3X2hhc2gsIHR4X2lkKToKICAgICIiIldyaXRlIGltbXV0YWJsZSBzeW0gb2JqZWN0IGxvY2stZnJlZSwgdGhlbiB1cGRhdGUgMSBzaGFyZCArIHJvb3QgREFHIHVuZGVyIGZsb2NrLiIiIgogICAgdDAgPSB0aW1lLnBlcmZfY291bnRlcigpCiAgICBzeW1fZGlnZXN0ID0gX3dyaXRlX29ial9pZl9taXNzaW5nKAogICAgICAgIHN0b3JlX3Jvb3QsCiAgICAgICAgInN5bSIsCiAgICAgICAgewogICAgICAgICAgICAic3ltX2lkIjogc3ltX2lkLAogICAgICAgICAgICAia2luZCI6IDEsCiAgICAgICAgICAgICJhcml0eSI6IDIsCiAgICAgICAgICAgICJlZmZfbWFzayI6IDEsCiAgICAgICAgICAgICJzeW1faGFzaCI6IG5ld19oYXNoLAogICAgICAgIH0sCiAgICApCgogICAgbG9ja19wYXRoID0gb3MucGF0aC5qb2luKHN0b3JlX3Jvb3QsICJsb2NrcyIsICJjYXMubG9jayIpCiAgICBrZXkgPSBzdHIoc3ltX2lkKQogICAgc19pZHggPSBzaGFyZF9pZHgoc3ltX2lkKQogICAgd2l0aCBvcGVuKGxvY2tfcGF0aCwgInIrIiwgZW5jb2Rpbmc9InV0Zi04IikgYXMgbGY6CiAgICAgICAgZmNudGwuZmxvY2sobGYuZmlsZW5vKCksIGZjbnRsLkxPQ0tfRVgpCiAgICAgICAgdHJ5OgogICAgICAgICAgICBjdXJfZGFnX2RpZ2VzdCA9IF9yZWFkX3JlZl9tYWluKHN0b3JlX3Jvb3QpCiAgICAgICAgICAgIGRhZyA9IF9yZWFkX29iaihzdG9yZV9yb290LCAiZGFnIiwgY3VyX2RhZ19kaWdlc3QpCiAgICAgICAgICAgIHNoYXJkID0gX3JlYWRfb2JqKHN0b3JlX3Jvb3QsICJzaGFyZCIsIGRhZ1sic2hhcmRzIl1bc19pZHhdKQogICAgICAgICAgICBzeW1ib2xzID0gc2hhcmRbInN5bWJvbHMiXQogICAgICAgICAgICBzeW1fb2JqcyA9IHNoYXJkWyJzeW1fb2JqcyJdCiAgICAgICAgICAgIGxhc3RfYmFzZSA9IHNoYXJkLmdldCgibGFzdF9iYXNlIiwge30pCiAgICAgICAgICAgIGN1cl9oYXNoID0gaW50KHN5bWJvbHMuZ2V0KGtleSwgMCkpCgogICAgICAgICAgICBpZiBjdXJfaGFzaCA9PSBuZXdfaGFzaDoKICAgICAgICAgICAgICAgIHJjID0gRVJSX09LCiAgICAgICAgICAgICAgICBzdGF0dXMgPSAiaWRlbXBvdGVudCIKICAgICAgICAgICAgICAgIG5ld19yb290ID0gZGFnWyJtZXJrbGVfcm9vdCJdCiAgICAgICAgICAgICAgICBuZXdfZGFnX2RpZ2VzdCA9IGN1cl9kYWdfZGlnZXN0CiAgICAgICAgICAgIGVsaWYgY3VyX2hhc2ggIT0gZXhwZWN0X2hhc2g6CiAgICAgICAgICAgICAgICBwcmV2X2Jhc2UgPSBsYXN0X2Jhc2UuZ2V0KGtleSkKICAgICAgICAgICAgICAgIGlmIHByZXZfYmFzZSBpcyBub3QgTm9uZSBhbmQgaW50KHByZXZfYmFzZSkgPT0gZXhwZWN0X2hhc2g6CiAgICAgICAgICAgICAgICAgICAgcmMgPSBFUlJfQ09ORkxJQ1RfRElWRVJHRU5UCiAgICAgICAgICAgICAgICAgICAgc3RhdHVzID0gImRpdmVyZ2VudF8zMDUiCiAgICAgICAgICAgICAgICBlbHNlOgogICAgICAgICAgICAgICAgICAgIHJjID0gRVJSX1NUQUxFX0NBUwogICAgICAgICAgICAgICAgICAgIHN0YXR1cyA9ICJzdGFsZV8zMDQiCiAgICAgICAgICAgICAgICBuZXdfcm9vdCA9IGRhZ1sibWVya2xlX3Jvb3QiXQogICAgICAgICAgICAgICAgbmV3X2RhZ19kaWdlc3QgPSBjdXJfZGFnX2RpZ2VzdAogICAgICAgICAgICBlbHNlOgogICAgICAgICAgICAgICAgc2VxID0gaW50KGRhZ1sic2VxIl0pICsgMQogICAgICAgICAgICAgICAgc3ltYm9sc1trZXldID0gbmV3X2hhc2gKICAgICAgICAgICAgICAgIHN5bV9vYmpzW2tleV0gPSBzeW1fZGlnZXN0CiAgICAgICAgICAgICAgICBsYXN0X2Jhc2Vba2V5XSA9IGV4cGVjdF9oYXNoCiAgICAgICAgICAgICAgICBuZXdfc2ggPSBzaGFyZF9tZXJrbGVfaGFzaChzeW1ib2xzKQogICAgICAgICAgICAgICAgbmV3X3NkID0gX3dyaXRlX29ial9pZl9taXNzaW5nKAogICAgICAgICAgICAgICAgICAgIHN0b3JlX3Jvb3QsCiAgICAgICAgICAgICAgICAgICAgInNoYXJkIiwKICAgICAgICAgICAgICAgICAgICB7CiAgICAgICAgICAgICAgICAgICAgICAgICJzaGFyZCI6IHNfaWR4LAogICAgICAgICAgICAgICAgICAgICAgICAibWVya2xlX2hhc2giOiBuZXdfc2gsCiAgICAgICAgICAgICAgICAgICAgICAgICJzeW1ib2xzIjogc3ltYm9scywKICAgICAgICAgICAgICAgICAgICAgICAgInN5bV9vYmpzIjogc3ltX29ianMsCiAgICAgICAgICAgICAgICAgICAgICAgICJsYXN0X2Jhc2UiOiBsYXN0X2Jhc2UsCiAgICAgICAgICAgICAgICAgICAgfSwKICAgICAgICAgICAgICAgICkKICAgICAgICAgICAgICAgIHNoYXJkcyA9IGxpc3QoZGFnWyJzaGFyZHMiXSkKICAgICAgICAgICAgICAgIHNoYXJkX2hhc2hlcyA9IGxpc3QoZGFnWyJzaGFyZF9oYXNoZXMiXSkKICAgICAgICAgICAgICAgIHNoYXJkc1tzX2lkeF0gPSBuZXdfc2QKICAgICAgICAgICAgICAgIHNoYXJkX2hhc2hlc1tzX2lkeF0gPSBuZXdfc2gKICAgICAgICAgICAgICAgIG5ld19yb290ID0gcm9vdF9mcm9tX3NoYXJkX2hhc2hlcyhzaGFyZF9oYXNoZXMpCiAgICAgICAgICAgICAgICBuZXdfZGFnX2RpZ2VzdCA9IF93cml0ZV9vYmpfaWZfbWlzc2luZygKICAgICAgICAgICAgICAgICAgICBzdG9yZV9yb290LAogICAgICAgICAgICAgICAgICAgICJkYWciLAogICAgICAgICAgICAgICAgICAgIHsKICAgICAgICAgICAgICAgICAgICAgICAgInBhcmVudF9kYWciOiBjdXJfZGFnX2RpZ2VzdCwKICAgICAgICAgICAgICAgICAgICAgICAgInNlcSI6IHNlcSwKICAgICAgICAgICAgICAgICAgICAgICAgIm1lcmtsZV9yb290IjogbmV3X3Jvb3QsCiAgICAgICAgICAgICAgICAgICAgICAgICJzaGFyZHMiOiBzaGFyZHMsCiAgICAgICAgICAgICAgICAgICAgICAgICJzaGFyZF9oYXNoZXMiOiBzaGFyZF9oYXNoZXMsCiAgICAgICAgICAgICAgICAgICAgICAgICJ0eF9pZCI6IHR4X2lkLAogICAgICAgICAgICAgICAgICAgIH0sCiAgICAgICAgICAgICAgICApCiAgICAgICAgICAgICAgICB0eF9kaXIgPSBvcy5wYXRoLmpvaW4oc3RvcmVfcm9vdCwgInR4bG9nIiwgZiJzaGFyZC17c2hhMjU2X2hleCh0eF9pZC5lbmNvZGUoJ3V0Zi04JykpWzoyXX0iKQogICAgICAgICAgICAgICAgb3MubWFrZWRpcnModHhfZGlyLCBleGlzdF9vaz1UcnVlKQogICAgICAgICAgICAgICAgdHhfcGF0aCA9IG9zLnBhdGguam9pbih0eF9kaXIsIGYie3NlcTowNmR9LXtzaGEyNTZfaGV4KCh0eF9pZCArIG5ld19kYWdfZGlnZXN0KS5lbmNvZGUoJ3V0Zi04JykpWzoxNl19LnR4IikKICAgICAgICAgICAgICAgIHdpdGggb3Blbih0eF9wYXRoLCAidyIsIGVuY29kaW5nPSJ1dGYtOCIpIGFzIHRmOgogICAgICAgICAgICAgICAgICAgIHRmLndyaXRlKGYie3NlcX1cdHt0eF9pZH1cdHtzeW1faWR9XHR7ZXhwZWN0X2hhc2h9XHR7bmV3X2hhc2h9XHR7bmV3X2RhZ19kaWdlc3R9XG4iKQogICAgICAgICAgICAgICAgX3dyaXRlX3JlZl9tYWluX2F0b21pYyhzdG9yZV9yb290LCBuZXdfZGFnX2RpZ2VzdCkKICAgICAgICAgICAgICAgIHJjID0gRVJSX09LCiAgICAgICAgICAgICAgICBzdGF0dXMgPSAiY29tbWl0dGVkIgogICAgICAgIGZpbmFsbHk6CiAgICAgICAgICAgIGZjbnRsLmZsb2NrKGxmLmZpbGVubygpLCBmY250bC5MT0NLX1VOKQoKICAgIGxhdF9tcyA9ICh0aW1lLnBlcmZfY291bnRlcigpIC0gdDApICogMTAwMC4wCiAgICByZXR1cm4gewogICAgICAgICJvcCI6ICJwYXRjaCIsCiAgICAgICAgInJjIjogcmMsCiAgICAgICAgInN0YXR1cyI6IHN0YXR1cywKICAgICAgICAic3ltX2lkIjogc3ltX2lkLAogICAgICAgICJyb290IjogbmV3X3Jvb3QsCiAgICAgICAgImRhZyI6IG5ld19kYWdfZGlnZXN0LAogICAgICAgICJsYXRfbXMiOiBsYXRfbXMsCiAgICB9CgoKZGVmIF93b3JrZXJfZXhlYyh0YXNrKToKICAgIGlmIHRhc2tbMF0gPT0gInF1ZXJ5IjoKICAgICAgICByZXR1cm4gZ3NfcXVlcnlfb3AodGFza1sxXSwgdGFza1syXSkKICAgIHJldHVybiBnc19wYXRjaF9vcCh0YXNrWzFdLCB0YXNrWzJdLCB0YXNrWzNdLCB0YXNrWzRdLCB0YXNrWzVdKQoKCmRlZiBwZXJjZW50aWxlKHZhbHVlcywgcCk6CiAgICBpZiBub3QgdmFsdWVzOgogICAgICAgIHJldHVybiAwLjAKICAgIHMgPSBzb3J0ZWQodmFsdWVzKQogICAgaWR4ID0gbWF4KDAsIG1pbihsZW4ocykgLSAxLCBpbnQocm91bmQoKHAgLyAxMDAuMCkgKiAobGVuKHMpIC0gMSkpKSkpCiAgICByZXR1cm4gcm91bmQoc1tpZHhdLCAzKQoKCmRlZiBsYXRlbmN5X3N0YXRzKHZhbHVlcyk6CiAgICBpZiBub3QgdmFsdWVzOgogICAgICAgIHJldHVybiB7ImNvdW50IjogMCwgIm1pbl9tcyI6IDAuMCwgInA1MF9tcyI6IDAuMCwgInA5NV9tcyI6IDAuMCwgInA5OV9tcyI6IDAuMCwgIm1heF9tcyI6IDAuMH0KICAgIHJldHVybiB7CiAgICAgICAgImNvdW50IjogbGVuKHZhbHVlcyksCiAgICAgICAgIm1pbl9tcyI6IHJvdW5kKG1pbih2YWx1ZXMpLCAzKSwKICAgICAgICAicDUwX21zIjogcGVyY2VudGlsZSh2YWx1ZXMsIDUwKSwKICAgICAgICAicDk1X21zIjogcGVyY2VudGlsZSh2YWx1ZXMsIDk1KSwKICAgICAgICAicDk5X21zIjogcGVyY2VudGlsZSh2YWx1ZXMsIDk5KSwKICAgICAgICAibWF4X21zIjogcm91bmQobWF4KHZhbHVlcyksIDMpLAogICAgfQoKCmRlZiB2ZXJpZnlfc3RvcmVfaW50ZWdyaXR5KHN0b3JlX3Jvb3QpOgogICAgZm9yYmlkZGVuID0gW10KICAgIGZvciByb290LCBfLCBmaWxlcyBpbiBvcy53YWxrKHN0b3JlX3Jvb3QpOgogICAgICAgIGZvciBmbiBpbiBmaWxlczoKICAgICAgICAgICAgbG93ID0gZm4ubG93ZXIoKQogICAgICAgICAgICBpZiBsb3cuc3RhcnRzd2l0aCgibWFuaWZlc3QiKSBvciBsb3cgaW4gKCJjbWFrZWxpc3RzLnR4dCIsICJtYWtlZmlsZSIsICJpbmRleC5qc29uIik6CiAgICAgICAgICAgICAgICBmb3JiaWRkZW4uYXBwZW5kKG9zLnBhdGguam9pbihyb290LCBmbikpCiAgICBpZiBmb3JiaWRkZW46CiAgICAgICAgcmFpc2UgQXNzZXJ0aW9uRXJyb3IoZiJNYW51YWwgbWFuaWZlc3QgZmlsZXMgZm91bmQ6IHtmb3JiaWRkZW59IikKCiAgICBkYWdfZGlnZXN0ID0gX3JlYWRfcmVmX21haW4oc3RvcmVfcm9vdCkKICAgIGRhZyA9IF9yZWFkX29iaihzdG9yZV9yb290LCAiZGFnIiwgZGFnX2RpZ2VzdCkKICAgIHJlY29tcHV0ZWRfc2hhcmRfaGFzaGVzID0gW10KICAgIHRvdGFsX3N5bXMgPSAwCiAgICBmb3IgaSBpbiByYW5nZShTSEFSRF9DT1VOVCk6CiAgICAgICAgc2hhcmQgPSBfcmVhZF9vYmooc3RvcmVfcm9vdCwgInNoYXJkIiwgZGFnWyJzaGFyZHMiXVtpXSkKICAgICAgICBzaCA9IHNoYXJkX21lcmtsZV9oYXNoKHNoYXJkWyJzeW1ib2xzIl0pCiAgICAgICAgaWYgc2ggIT0gaW50KGRhZ1sic2hhcmRfaGFzaGVzIl1baV0pIG9yIHNoICE9IGludChzaGFyZFsibWVya2xlX2hhc2giXSk6CiAgICAgICAgICAgIHJhaXNlIEFzc2VydGlvbkVycm9yKGYiU2hhcmQge2l9IE1lcmtsZSBoYXNoIG1pc21hdGNoIikKICAgICAgICBmb3Igaywgc3ltX2RpZ2VzdCBpbiBzaGFyZFsic3ltX29ianMiXS5pdGVtcygpOgogICAgICAgICAgICBzeW1fb2JqID0gX3JlYWRfb2JqKHN0b3JlX3Jvb3QsICJzeW0iLCBzeW1fZGlnZXN0KQogICAgICAgICAgICBpZiBpbnQoc3ltX29ialsic3ltX2hhc2giXSkgIT0gaW50KHNoYXJkWyJzeW1ib2xzIl1ba10pOgogICAgICAgICAgICAgICAgcmFpc2UgQXNzZXJ0aW9uRXJyb3IoZiJTeW1ib2wgb2JqZWN0IGhhc2ggZHJpZnQgZm9yIHN5bV9pZD17a30iKQogICAgICAgIHJlY29tcHV0ZWRfc2hhcmRfaGFzaGVzLmFwcGVuZChzaCkKICAgICAgICB0b3RhbF9zeW1zICs9IGxlbihzaGFyZFsic3ltYm9scyJdKQoKICAgIHJlY29tcHV0ZWRfcm9vdCA9IHJvb3RfZnJvbV9zaGFyZF9oYXNoZXMocmVjb21wdXRlZF9zaGFyZF9oYXNoZXMpCiAgICBpZiByZWNvbXB1dGVkX3Jvb3QgIT0gaW50KGRhZ1sibWVya2xlX3Jvb3QiXSk6CiAgICAgICAgcmFpc2UgQXNzZXJ0aW9uRXJyb3IoZiJNZXJrbGUgcm9vdCBtaXNtYXRjaDogc3RvcmVkPXtkYWdbJ21lcmtsZV9yb290J119IHJlY29tcHV0ZWQ9e3JlY29tcHV0ZWRfcm9vdH0iKQogICAgcmV0dXJuIHsiZGFnX3NlcSI6IGRhZ1sic2VxIl0sICJtZXJrbGVfcm9vdCI6IHJlY29tcHV0ZWRfcm9vdCwgInN5bWJvbF9jb3VudCI6IHRvdGFsX3N5bXMsICJtYW51YWxfbWFuaWZlc3RzIjogMH0KCgpkZWYgcnVuX2JlbmNobWFya190aWVyKG5fdHgsIHdvcmtlcnMpOgogICAgc3RvcmVfYSA9IHRlbXBmaWxlLm1rZHRlbXAocHJlZml4PWYiZ3Nfc3RvcmVfYmVuY2hfe25fdHh9YV8iLCBkaXI9Ii90bXAiKQogICAgc3RvcmVfYiA9IHRlbXBmaWxlLm1rZHRlbXAocHJlZml4PWYiZ3Nfc3RvcmVfYmVuY2hfe25fdHh9Yl8iLCBkaXI9Ii90bXAiKQogICAgc3RvcmVfYyA9IHRlbXBmaWxlLm1rZHRlbXAocHJlZml4PWYiZ3Nfc3RvcmVfYmVuY2hfe25fdHh9Y18iLCBkaXI9Ii90bXAiKQogICAgdHJ5OgogICAgICAgIGJhc2UgPSB7aTogaGFzaF9zeW1ib2woMSwgaSwgMiwgMSwgMTAwMCArIGkpIGZvciBpIGluIHJhbmdlKDEsIG5fdHggKyAxKX0KICAgICAgICBpbml0X3N0b3JlKHN0b3JlX2EsIGJhc2UpCiAgICAgICAgaW5pdF9zdG9yZShzdG9yZV9iLCBiYXNlKQogICAgICAgIGluaXRfc3RvcmUoc3RvcmVfYywgYmFzZSkKCiAgICAgICAgcGF0Y2hfdGFza3NfYSA9IFtdCiAgICAgICAgcGF0Y2hfdGFza3NfYiA9IFtdCiAgICAgICAgZm9yIGkgaW4gcmFuZ2UoMSwgbl90eCArIDEpOgogICAgICAgICAgICBuZXdfaCA9IGhhc2hfc3ltYm9sKDEsIGksIDIsIDEsIDUwMDAgKyBpKQogICAgICAgICAgICBwYXRjaF90YXNrc19hLmFwcGVuZCgoInBhdGNoIiwgc3RvcmVfYSwgaSwgYmFzZVtpXSwgbmV3X2gsIGYidHhBLXtuX3R4fS17aX0iKSkKICAgICAgICAgICAgcGF0Y2hfdGFza3NfYi5hcHBlbmQoKCJwYXRjaCIsIHN0b3JlX2IsIGksIGJhc2VbaV0sIG5ld19oLCBmInR4Qi17bl90eH0te2l9IikpCgogICAgICAgIHJuZ19hID0gcmFuZG9tLlJhbmRvbSgxMDEgKyBuX3R4KQogICAgICAgIHJuZ19iID0gcmFuZG9tLlJhbmRvbSgyMDIgKyBuX3R4KQogICAgICAgIHJuZ19hLnNodWZmbGUocGF0Y2hfdGFza3NfYSkKICAgICAgICBybmdfYi5zaHVmZmxlKHBhdGNoX3Rhc2tzX2IpCgogICAgICAgIHF1ZXJ5X2NvdW50ID0gbWF4KDEwLCBuX3R4IC8vIDUpCiAgICAgICAgcXVlcnlfdGFza3NfYSA9IFsoInF1ZXJ5Iiwgc3RvcmVfYSwgKGkgJSBuX3R4KSArIDEpIGZvciBpIGluIHJhbmdlKHF1ZXJ5X2NvdW50KV0KICAgICAgICBtaXhlZF9hID0gbGlzdChwYXRjaF90YXNrc19hKSArIHF1ZXJ5X3Rhc2tzX2EKICAgICAgICBybmdfYS5zaHVmZmxlKG1peGVkX2EpCgogICAgICAgIHRfd2FsbDAgPSB0aW1lLnBlcmZfY291bnRlcigpCiAgICAgICAgd2l0aCBjb25jdXJyZW50LmZ1dHVyZXMuUHJvY2Vzc1Bvb2xFeGVjdXRvcihtYXhfd29ya2Vycz13b3JrZXJzKSBhcyBleDoKICAgICAgICAgICAgcmVzdWx0c19hID0gbGlzdChleC5tYXAoX3dvcmtlcl9leGVjLCBtaXhlZF9hKSkKICAgICAgICB3YWxsX21zID0gKHRpbWUucGVyZl9jb3VudGVyKCkgLSB0X3dhbGwwKSAqIDEwMDAuMAoKICAgICAgICB3aXRoIGNvbmN1cnJlbnQuZnV0dXJlcy5Qcm9jZXNzUG9vbEV4ZWN1dG9yKG1heF93b3JrZXJzPXdvcmtlcnMpIGFzIGV4OgogICAgICAgICAgICByZXN1bHRzX2IgPSBsaXN0KGV4Lm1hcChfd29ya2VyX2V4ZWMsIHBhdGNoX3Rhc2tzX2IpKQoKICAgICAgICBwYXRjaF9sYXRzID0gW3JbImxhdF9tcyJdIGZvciByIGluIHJlc3VsdHNfYSBpZiByWyJvcCJdID09ICJwYXRjaCJdCiAgICAgICAgcXVlcnlfbGF0cyA9IFtyWyJsYXRfbXMiXSBmb3IgciBpbiByZXN1bHRzX2EgaWYgclsib3AiXSA9PSAicXVlcnkiXQogICAgICAgIGFsbF9sYXRzID0gW3JbImxhdF9tcyJdIGZvciByIGluIHJlc3VsdHNfYV0KCiAgICAgICAgY29tbWl0dGVkX2EgPSBzdW0oMSBmb3IgciBpbiByZXN1bHRzX2EgaWYgclsib3AiXSA9PSAicGF0Y2giIGFuZCByWyJyYyJdID09IEVSUl9PSykKICAgICAgICBjb21taXR0ZWRfYiA9IHN1bSgxIGZvciByIGluIHJlc3VsdHNfYiBpZiByWyJvcCJdID09ICJwYXRjaCIgYW5kIHJbInJjIl0gPT0gRVJSX09LKQogICAgICAgIGlmIGNvbW1pdHRlZF9hICE9IG5fdHggb3IgY29tbWl0dGVkX2IgIT0gbl90eDoKICAgICAgICAgICAgcmFpc2UgQXNzZXJ0aW9uRXJyb3IoZiJFeHBlY3RlZCB7bl90eH0gY29tbWl0cywgZ290IGE9e2NvbW1pdHRlZF9hfSBiPXtjb21taXR0ZWRfYn0iKQoKICAgICAgICBpbnRlZ19hID0gdmVyaWZ5X3N0b3JlX2ludGVncml0eShzdG9yZV9hKQogICAgICAgIGludGVnX2IgPSB2ZXJpZnlfc3RvcmVfaW50ZWdyaXR5KHN0b3JlX2IpCiAgICAgICAgaWYgaW50ZWdfYVsibWVya2xlX3Jvb3QiXSAhPSBpbnRlZ19iWyJtZXJrbGVfcm9vdCJdOgogICAgICAgICAgICByYWlzZSBBc3NlcnRpb25FcnJvcigKICAgICAgICAgICAgICAgIGYiTm9uLWNvbW11dGF0aXZlIE1lcmtsZSByb290IGZvciB7bl90eH0gdHg6IHtpbnRlZ19hWydtZXJrbGVfcm9vdCddfSAhPSB7aW50ZWdfYlsnbWVya2xlX3Jvb3QnXX0iCiAgICAgICAgICAgICkKCiAgICAgICAgc3ltX2lkZW1fbmV3ID0gaGFzaF9zeW1ib2woMSwgMSwgMiwgMSwgODAwMSkKICAgICAgICByMCA9IGdzX3BhdGNoX29wKHN0b3JlX2MsIDEsIGJhc2VbMV0sIHN5bV9pZGVtX25ldywgZiJpZGVtLXNlZWQte25fdHh9IikKICAgICAgICBhc3NlcnQgcjBbInJjIl0gPT0gRVJSX09LCiAgICAgICAgaWRlbV90YXNrcyA9IFsoInBhdGNoIiwgc3RvcmVfYywgMSwgYmFzZVsxXSwgc3ltX2lkZW1fbmV3LCBmImlkZW0te25fdHh9LXtrfSIpIGZvciBrIGluIHJhbmdlKDQpXQoKICAgICAgICBkaXZfdGFza3MgPSBbXQogICAgICAgIGZvciBzeW1faWQgaW4gKDIsIDMsIDQpOgogICAgICAgICAgICB3aW4gPSBnc19wYXRjaF9vcChzdG9yZV9jLCBzeW1faWQsIGJhc2Vbc3ltX2lkXSwgaGFzaF9zeW1ib2woMSwgc3ltX2lkLCAyLCAxLCA4MTAwICsgc3ltX2lkKSwgZiJkaXYtd2luLXtuX3R4fS17c3ltX2lkfSIpCiAgICAgICAgICAgIGFzc2VydCB3aW5bInJjIl0gPT0gRVJSX09LCiAgICAgICAgICAgIGRpdl90YXNrcy5hcHBlbmQoKCJwYXRjaCIsIHN0b3JlX2MsIHN5bV9pZCwgYmFzZVtzeW1faWRdLCBoYXNoX3N5bWJvbCgxLCBzeW1faWQsIDIsIDEsIDkxMDAgKyBzeW1faWQpLCBmImRpdi1sb3NlLXtuX3R4fS17c3ltX2lkfSIpKQoKICAgICAgICBzdGFsZV90YXNrcyA9IFsKICAgICAgICAgICAgKCJwYXRjaCIsIHN0b3JlX2MsIHN5bV9pZCwgYmFzZVtzeW1faWRdICsgNywgaGFzaF9zeW1ib2woMSwgc3ltX2lkLCAyLCAxLCA3MTAwICsgc3ltX2lkKSwgZiJzdGFsZS17bl90eH0te3N5bV9pZH0iKQogICAgICAgICAgICBmb3Igc3ltX2lkIGluICg1LCA2LCA3KQogICAgICAgIF0KCiAgICAgICAgd2l0aCBjb25jdXJyZW50LmZ1dHVyZXMuUHJvY2Vzc1Bvb2xFeGVjdXRvcihtYXhfd29ya2Vycz1taW4oOCwgd29ya2VycykpIGFzIGV4OgogICAgICAgICAgICBpZGVtX3JlcyA9IGxpc3QoZXgubWFwKF93b3JrZXJfZXhlYywgaWRlbV90YXNrcykpCiAgICAgICAgICAgIGRpdl9yZXMgPSBsaXN0KGV4Lm1hcChfd29ya2VyX2V4ZWMsIGRpdl90YXNrcykpCiAgICAgICAgICAgIHN0YWxlX3JlcyA9IGxpc3QoZXgubWFwKF93b3JrZXJfZXhlYywgc3RhbGVfdGFza3MpKQoKICAgICAgICBpZGVtX29rID0gc3VtKDEgZm9yIHIgaW4gaWRlbV9yZXMgaWYgclsicmMiXSA9PSBFUlJfT0sgYW5kIHJbInN0YXR1cyJdID09ICJpZGVtcG90ZW50IikKICAgICAgICBkaXZfMzA1ID0gc3VtKDEgZm9yIHIgaW4gZGl2X3JlcyBpZiByWyJyYyJdID09IEVSUl9DT05GTElDVF9ESVZFUkdFTlQpCiAgICAgICAgc3RhbGVfMzA0ID0gc3VtKDEgZm9yIHIgaW4gc3RhbGVfcmVzIGlmIHJbInJjIl0gPT0gRVJSX1NUQUxFX0NBUykKICAgICAgICBhc3NlcnQgaWRlbV9vayA9PSA0LCBmIkV4cGVjdGVkIDQgaWRlbXBvdGVudCwgZ290IHtpZGVtX29rfSIKICAgICAgICBhc3NlcnQgZGl2XzMwNSA9PSAzLCBmIkV4cGVjdGVkIDMgZGl2ZXJnZW50IDMwNSwgZ290IHtkaXZfMzA1fSIKICAgICAgICBhc3NlcnQgc3RhbGVfMzA0ID09IDMsIGYiRXhwZWN0ZWQgMyBzdGFsZSAzMDQsIGdvdCB7c3RhbGVfMzA0fSIKICAgICAgICBpbnRlZ19jID0gdmVyaWZ5X3N0b3JlX2ludGVncml0eShzdG9yZV9jKQoKICAgICAgICBhbGxfc3RhdHMgPSBsYXRlbmN5X3N0YXRzKGFsbF9sYXRzKQogICAgICAgIHBhdGNoX3N0YXRzID0gbGF0ZW5jeV9zdGF0cyhwYXRjaF9sYXRzKQogICAgICAgIHF1ZXJ5X3N0YXRzID0gbGF0ZW5jeV9zdGF0cyhxdWVyeV9sYXRzKQogICAgICAgIHA5NV9wYXNzID0gcGF0Y2hfc3RhdHNbInA5NV9tcyJdIDwgUDk1X1RBUkdFVF9NUyBhbmQgYWxsX3N0YXRzWyJwOTVfbXMiXSA8IFA5NV9UQVJHRVRfTVMKCiAgICAgICAgcmV0dXJuIHsKICAgICAgICAgICAgIm5fdHgiOiBuX3R4LAogICAgICAgICAgICAicXVlcnlfb3BzIjogcXVlcnlfY291bnQsCiAgICAgICAgICAgICJ3b3JrZXJzIjogd29ya2VycywKICAgICAgICAgICAgInNoYXJkcyI6IFNIQVJEX0NPVU5ULAogICAgICAgICAgICAid2FsbF9tcyI6IHJvdW5kKHdhbGxfbXMsIDIpLAogICAgICAgICAgICAidGhyb3VnaHB1dF9vcHNfcyI6IHJvdW5kKGxlbihtaXhlZF9hKSAvICh3YWxsX21zIC8gMTAwMC4wKSwgMSkgaWYgd2FsbF9tcyA+IDAgZWxzZSAwLjAsCiAgICAgICAgICAgICJwYXRjaF9sYXRlbmN5IjogcGF0Y2hfc3RhdHMsCiAgICAgICAgICAgICJxdWVyeV9sYXRlbmN5IjogcXVlcnlfc3RhdHMsCiAgICAgICAgICAgICJhbGxfbGF0ZW5jeSI6IGFsbF9zdGF0cywKICAgICAgICAgICAgInA5NV90YXJnZXRfbXMiOiBQOTVfVEFSR0VUX01TLAogICAgICAgICAgICAicDk1X3Bhc3MiOiBwOTVfcGFzcywKICAgICAgICAgICAgImNvbW11dGF0aXZlX3Jvb3QiOiBpbnRlZ19hWyJtZXJrbGVfcm9vdCJdLAogICAgICAgICAgICAiY29tbXV0YXRpdmUiOiBUcnVlLAogICAgICAgICAgICAibWFudWFsX21hbmlmZXN0cyI6IGludGVnX2FbIm1hbnVhbF9tYW5pZmVzdHMiXSArIGludGVnX2JbIm1hbnVhbF9tYW5pZmVzdHMiXSArIGludGVnX2NbIm1hbnVhbF9tYW5pZmVzdHMiXSwKICAgICAgICAgICAgImlkZW1wb3RlbnRfY29udmVyZ2VkIjogaWRlbV9vaywKICAgICAgICAgICAgImRpdmVyZ2VudF8zMDVfYmxvY2tlZCI6IGRpdl8zMDUsCiAgICAgICAgICAgICJzdGFsZV8zMDRfYmxvY2tlZCI6IHN0YWxlXzMwNCwKICAgICAgICAgICAgInRlbXBfZGlycyI6IFtzdG9yZV9hLCBzdG9yZV9iLCBzdG9yZV9jXSwKICAgICAgICB9CiAgICBmaW5hbGx5OgogICAgICAgIGZvciBkIGluIChzdG9yZV9hLCBzdG9yZV9iLCBzdG9yZV9jKToKICAgICAgICAgICAgc2h1dGlsLnJtdHJlZShkLCBpZ25vcmVfZXJyb3JzPVRydWUpCgoKZGVmIG1haW4oKToKICAgIHdvcmtlcnMgPSBtaW4oOCwgb3MuY3B1X2NvdW50KCkgb3IgNCkKICAgIHRpZXJzID0ge30KICAgIGFsbF9jbGVhbmVkID0gVHJ1ZQogICAgZm9yIG5fdHggaW4gKDEwMCwgMTAwMCk6CiAgICAgICAgcmVzID0gcnVuX2JlbmNobWFya190aWVyKG5fdHgsIHdvcmtlcnMpCiAgICAgICAgZm9yIGQgaW4gcmVzLnBvcCgidGVtcF9kaXJzIik6CiAgICAgICAgICAgIGlmIG9zLnBhdGguZXhpc3RzKGQpOgogICAgICAgICAgICAgICAgYWxsX2NsZWFuZWQgPSBGYWxzZQogICAgICAgIHRpZXJzW2YidHhfe25fdHh9Il0gPSByZXMKCiAgICBvdmVyYWxsX3Bhc3MgPSBhbGwodFsicDk1X3Bhc3MiXSBmb3IgdCBpbiB0aWVycy52YWx1ZXMoKSkgYW5kIGFsbF9jbGVhbmVkCiAgICBvdXQgPSB7CiAgICAgICAgInN0YXR1cyI6ICJQQVNTIiBpZiBvdmVyYWxsX3Bhc3MgZWxzZSAiRkFJTCIsCiAgICAgICAgInA5NV90YXJnZXRfbXMiOiBQOTVfVEFSR0VUX01TLAogICAgICAgICJzaGFyZHMiOiBTSEFSRF9DT1VOVCwKICAgICAgICAid29ya2VycyI6IHdvcmtlcnMsCiAgICAgICAgImNwdV9jb3VudCI6IG9zLmNwdV9jb3VudCgpIG9yIDAsCiAgICAgICAgInRlbXBfY2xlYW51cF9vayI6IGFsbF9jbGVhbmVkLAogICAgICAgICJ0aWVycyI6IHRpZXJzLAogICAgfQogICAgcHJpbnQoanNvbi5kdW1wcyhvdXQsIGluZGVudD0yKSkKICAgIGlmIG5vdCBvdmVyYWxsX3Bhc3M6CiAgICAgICAgcmFpc2UgU3lzdGVtRXhpdCgxKQoKCmlmIF9fbmFtZV9fID09ICJfX21haW5fXyI6CiAgICBtYWluKCkK\\\',\\n    }\\n    for _flg in list(_EMBS.keys()):\\n        if len(_sys.argv) > 1 and _sys.argv[1] == _flg:\\n            _code = _b64.b64decode(_EMBS[_flg]).decode(\\\'utf-8\\\')\\n            _sys.argv = [_sys.argv[0]] + _sys.argv[2:]\\n            _ns = {\\\'__name__\\\': \\\'__main__\\\', \\\'__file__\\\': __file__, \\\'__package__\\\': None}\\n            exec(compile(_code, _sys.argv[0] + \\\'::\\\' + _flg, \\\'exec\\\'), _ns)\\n            _sys.exit(0)\\n_gs_maybe_dispatch_embedded()\\n# --- End unified runner dispatch ---\\nimport hashlib\\nimport importlib.util\\nimport json\\nimport os\\nimport re\\nimport shutil\\nimport struct\\nimport subprocess\\nimport sys\\nimport tempfile\\n\\nREPO = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))\\nSEED_COMPILER = os.path.join(REPO, "bootstrap", "gs-seed.x86_64.elf")\\nGS_MODULE_PATH = os.path.join(REPO, "std", "symbol_store.gs")\\nPY_STORE_PATH = os.path.join(REPO, "scripts", "gs-symbol-store.py")\\n\\nMAIN_RE = re.compile(r"(?m)^fn\\\\s+main\\\\s*\\\\([^)]*\\\\)\\\\s*->\\\\s*int\\\\s*=\\\\s*[^;]+;")\\n\\n\\ndef load_py_store():\\n    spec = importlib.util.spec_from_file_location("gs_symbol_store", PY_STORE_PATH)\\n    mod = importlib.util.module_from_spec(spec)\\n    spec.loader.exec_module(mod)\\n    return mod\\n\\n\\ndef inspect_elf_static(elf_path):\\n    with open(elf_path, "rb") as f:\\n        data = f.read()\\n    if data[:4] != b"\\\\x7fELF" or data[4] != 2:\\n        raise AssertionError(f"Not an ELF64 binary: {elf_path}")\\n    e_phoff = struct.unpack_from("<Q", data, 32)[0]\\n    e_shoff = struct.unpack_from("<Q", data, 40)[0]\\n    e_phentsize, e_phnum, e_shentsize, e_shnum = struct.unpack_from("<HHHH", data, 54)\\n    PT_INTERP, PT_DYNAMIC, SHT_DYNAMIC, DT_NEEDED = 3, 2, 6, 1\\n    interp = dyn_ph = 0\\n    for i in range(e_phnum):\\n        p_type = struct.unpack_from("<I", data, e_phoff + i * e_phentsize)[0]\\n        if p_type == PT_INTERP:\\n            interp += 1\\n        elif p_type == PT_DYNAMIC:\\n            dyn_ph += 1\\n    dyn_sec = needed = 0\\n    for i in range(e_shnum):\\n        off = e_shoff + i * e_shentsize\\n        sh_type = struct.unpack_from("<I", data, off + 4)[0]\\n        if sh_type == SHT_DYNAMIC:\\n            dyn_sec += 1\\n            sh_offset = struct.unpack_from("<Q", data, off + 24)[0]\\n            sh_size = struct.unpack_from("<Q", data, off + 32)[0]\\n            for d_off in range(sh_offset, sh_offset + sh_size, 16):\\n                d_tag = struct.unpack_from("<q", data, d_off)[0]\\n                if d_tag == DT_NEEDED:\\n                    needed += 1\\n                elif d_tag == 0:\\n                    break\\n    return interp, max(dyn_sec, dyn_ph), needed\\n\\n\\ndef det_compile(src_path, out_path):\\n    cmd = [\\n        SEED_COMPILER,\\n        "--det-compile",\\n        src_path,\\n        out_path,\\n        "--no-isolate",\\n        "--regions",\\n        "0",\\n        "--scalars",\\n        "0",\\n    ]\\n    r = subprocess.run(cmd, cwd=REPO, capture_output=True, text=True, timeout=30)\\n    if r.returncode != 0:\\n        raise AssertionError(\\n            f"Compile failed for {src_path} (rc={r.returncode}): {r.stdout} {r.stderr}"\\n        )\\n    with open(out_path, "rb") as f:\\n        b = f.read()\\n    return len(b), hashlib.sha256(b).hexdigest()\\n\\n\\ndef run_gs_empty_env(elf_path, arg_int=0):\\n    r = subprocess.run(\\n        ["/usr/bin/env", "-i", "PATH=", elf_path],\\n        input=struct.pack("<q", arg_int),\\n        capture_output=True,\\n        timeout=10,\\n    )\\n    if r.returncode != 0:\\n        raise AssertionError(f"Unexpected process rc={r.returncode} for {elf_path}")\\n    if len(r.stdout) != 8:\\n        raise AssertionError(f"Expected 8-byte i64 stdout, got {len(r.stdout)} bytes")\\n    return struct.unpack("<q", r.stdout)[0]\\n\\n\\ndef compile_and_eval(base_src, tmpdir, label, main_expr):\\n    if not MAIN_RE.search(base_src):\\n        raise AssertionError("Could not locate fn main(...) in std/symbol_store.gs")\\n    mutated = MAIN_RE.sub(f"fn main(x:int) -> int = {main_expr};", base_src, count=1)\\n    src_path = os.path.join(tmpdir, f"{label}.gs")\\n    elf_path = os.path.join(tmpdir, f"{label}.elf")\\n    with open(src_path, "w", encoding="utf-8") as f:\\n        f.write(mutated)\\n    det_compile(src_path, elf_path)\\n    interp, dyn_sec, needed = inspect_elf_static(elf_path)\\n    assert (interp, dyn_sec, needed) == (0, 0, 0), f"{label}: non-zero-libc ({interp},{dyn_sec},{needed})"\\n    return run_gs_empty_env(elf_path, 0)\\n\\n\\ndef main():\\n    py = load_py_store()\\n    with open(GS_MODULE_PATH, "r", encoding="utf-8") as f:\\n        base_src = f.read()\\n\\n    # Use a single harness template that dispatches on input integer `x` so we only compile ONCE\\n    # for all parity cases (fast & deterministic!).\\n    harness_cases = [\\n        # (case_id, name, gs_expr, py_fn)\\n        (0, "selftest_zero", "symstore_selftest(0)", lambda: 0),\\n    ]\\n\\n    tmpdir = tempfile.mkdtemp(prefix="gs_symstore_parity_")\\n    passed = 0\\n    failed = 0\\n    try:\\n        # 1. Determinism & zero-libc hygiene on unmodified std/symbol_store.gs\\n        elf_a = os.path.join(tmpdir, "symstore_a.elf")\\n        elf_b = os.path.join(tmpdir, "symstore_b.elf")\\n        size_a, sha_a = det_compile(GS_MODULE_PATH, elf_a)\\n        size_b, sha_b = det_compile(GS_MODULE_PATH, elf_b)\\n        assert sha_a == sha_b, f"Non-deterministic compile: {sha_a} != {sha_b}"\\n        interp, dyn_sec, needed = inspect_elf_static(elf_a)\\n        assert (interp, dyn_sec, needed) == (0, 0, 0), f"ELF hygiene failed: {(interp, dyn_sec, needed)}"\\n        st_rc = run_gs_empty_env(elf_a, 0)\\n        assert st_rc == 0, f"std/symbol_store.gs selftest failed: {st_rc}"\\n        passed += 1\\n\\n        # 2. Build a single dispatcher ELF covering all positive, idempotent, update, replay, and 301..313 negative cases.\\n        def build_store(name):\\n            p = os.path.join(tmpdir, name)\\n            py.ensure_store_dirs(p)\\n            return p\\n\\n        def py_err_code(fn):\\n            try:\\n                fn()\\n                return 0\\n            except py.StoreError as exc:\\n                return int(exc.code)\\n\\n        # Positive patch, query, replay, idempotent, update, crash/replay on real temp .gs-store/\\n        s_pos = build_store("store_pos")\\n        h1_py = py.hash_symbol(1, 1001, 2, 3, 5005)\\n        h2_py = py.hash_symbol(1, 1001, 2, 1, 6006)\\n        r_p1 = py.cmd_patch(s_pos, sym_id=7, kind=1, name_hash=1001, arity=2, eff_mask=3, body_hash=5005, shard_locks=[7])\\n        r_q1 = py.cmd_query(s_pos, sym_id=7)\\n        r_qr = py.cmd_query(s_pos, want_root=True)\\n        # Idempotent patch\\n        r_idem = py.cmd_patch(s_pos, sym_id=7, kind=1, name_hash=1001, arity=2, eff_mask=3, body_hash=5005)\\n        # Effect-narrowing update patch\\n        r_upd = py.cmd_patch(s_pos, sym_id=7, kind=1, name_hash=1001, arity=2, eff_mask=1, body_hash=6006, base_sym_hash=h1_py, prev_eff_mask=3)\\n        # Crash simulation: corrupt refs/main, then recover via cmd_replay\\n        refs_path = os.path.join(s_pos, "refs", "main")\\n        with open(refs_path, "w", encoding="utf-8") as f:\\n            f.write("{corrupt-crash-state")\\n        r_rep = py.cmd_replay(s_pos, rebuild_refs=True)\\n        r_q2 = py.cmd_query(s_pos, sym_id=7)\\n        assert r_p1["sym_hash"] == h1_py and r_q1["symbol"]["sym_hash"] == h1_py and r_qr["root"] > 0\\n        assert r_idem.get("idempotent") is True\\n        assert r_upd["sym_hash"] == h2_py\\n        assert r_rep["status"] == "ok" and r_q2["symbol"]["sym_hash"] == h2_py\\n\\n        # Prepare store for negative cases\\n        s_neg = build_store("store_neg")\\n        py.cmd_patch(s_neg, sym_id=12, kind=1, name_hash=2001, arity=2, eff_mask=1, body_hash=7001)\\n        h_s12 = py.hash_symbol(1, 2001, 2, 1, 7001)\\n        s_miss = os.path.join(tmpdir, "does_not_exist")\\n\\n        # Pure-GS vs Python parity matrix (exact integer codes 0 and 301..313)\\n        cases = [\\n            ("hash_symbol_parity", "symstore_hash_symbol(1, 1001, 2, 3, 5005)", h1_py),\\n            ("hash_symbol_update", "symstore_hash_symbol(1, 1001, 2, 1, 6006)", h2_py),\\n            ("shard_id_7", "sym_shard_id(7)", py.sym_shard_id(7)),\\n            ("shard_id_127", "sym_shard_id(127)", py.sym_shard_id(127)),\\n            ("pos_node_valid", "symstore_validate_node(1, 12345, 2, 3, 0)", 0),\\n            ("pos_edge_valid", "symstore_validate_edge(12345, 67890, 1)", 0),\\n            ("pos_cas_ok", f"symstore_check_cas({h1_py}, {h1_py}, {h2_py})", 0),\\n            ("pos_eff_narrow", "symstore_check_effect_narrow(3, 1)", 0),\\n            ("pos_idempotent_conflict", f"symstore_detect_conflict(7, {h1_py}, {h1_py}, 7, {h1_py}, {h1_py})", 0),\\n            ("pos_lock_order", "symstore_check_lock_order(3, 12)", py_err_code(lambda: py.validate_lock_order([3, 12]))),\\n            ("pos_txlog_rec", "symstore_validate_txlog_record(7, 2, 1, 111, 222, 333)", 0),\\n            ("pos_replay_step", "symstore_replay_step_ok(1, 2, 222, 222)", 0),\\n            ("pos_cli_query", "symstore_cli_check(1, 1, 0, 1)", 0),\\n            ("pos_cli_patch", "symstore_cli_check(2, 3, 0, 1)", 0),\\n            ("pos_cli_replay", "symstore_cli_check(4, 0, 0, 1)", 0),\\n            ("err_301_bad_kind", "symstore_validate_node(99, 12345, 2, 0, 0)",\\n             py_err_code(lambda: py.cmd_patch(s_neg, sym_id=13, kind=99, name_hash=1, arity=0, eff_mask=0, body_hash=1))),\\n            ("err_302_bad_hash", "symstore_validate_node(1, 0, 2, 0, 0)",\\n             py_err_code(lambda: py.cmd_patch(s_neg, sym_id=13, kind=1, name_hash=0, arity=0, eff_mask=0, body_hash=1))),\\n            ("err_303_bad_arity", "symstore_validate_node(1, 12345, 7, 0, 0)",\\n             py_err_code(lambda: py.cmd_patch(s_neg, sym_id=13, kind=1, name_hash=1, arity=7, eff_mask=0, body_hash=1))),\\n            ("err_304_stale_cas", f"symstore_check_cas({h_s12}, 999, 888)",\\n             py_err_code(lambda: py.cmd_patch(s_neg, sym_id=12, kind=1, name_hash=2001, arity=2, eff_mask=1, body_hash=7002, base_sym_hash=0))),\\n            ("err_304_replay_root_mismatch", "symstore_replay_step_ok(1, 2, 111, 222)", 304),\\n            ("err_305_conflict_divergent", f"symstore_detect_conflict(12, {h_s12}, 100, 12, {h_s12}, 200)",\\n             py_err_code(lambda: py.cmd_patch(s_neg, sym_id=12, kind=1, name_hash=2001, arity=2, eff_mask=1, body_hash=7003, base_sym_hash=12345))),\\n            ("err_306_dangling_edge", "symstore_validate_edge(12345, 0, 1)",\\n             py_err_code(lambda: py.cmd_query(s_neg, sym_id=99999))),\\n            ("err_307_cycle", "symstore_validate_edge(12345, 12345, 1)",\\n             py_err_code(lambda: py.cmd_patch(s_neg, sym_id=13, kind=1, name_hash=1, arity=0, eff_mask=0, body_hash=1, edge_dsts=[13]))),\\n            ("err_308_effect_widen", "symstore_check_effect_narrow(1, 17)",\\n             py_err_code(lambda: py.cmd_patch(s_neg, sym_id=12, kind=1, name_hash=2001, arity=2, eff_mask=17, body_hash=7004, prev_eff_mask=1))),\\n            ("err_309_bad_tx", "symstore_validate_tx(10, 10, 12345, 10, 20, 1)",\\n             py_err_code(lambda: py.cmd_patch(s_neg, sym_id=13, kind=1, name_hash=1, arity=0, eff_mask=999, body_hash=1))),\\n            ("err_310_bad_cli_store_missing", "symstore_cli_check(1, 1, 0, 0)",\\n             py_err_code(lambda: py.cmd_query(s_miss, sym_id=1))),\\n            ("err_310_bad_cli_args", "symstore_cli_check(2, 2, 0, 1)", 310),\\n            ("err_311_bad_shard", "symstore_validate_txlog_record(64, 2, 1, 111, 222, 333)",\\n             py_err_code(lambda: py.validate_lock_order([64]))),\\n            ("err_312_bad_lock_order", "symstore_check_lock_order(12, 3)",\\n             py_err_code(lambda: py.validate_lock_order([12, 3]))),\\n            ("err_312_dup_lock_order", "symstore_check_lock_order(5, 5)",\\n             py_err_code(lambda: py.validate_lock_order([5, 5]))),\\n            ("err_313_txlog_replay", "symstore_validate_txlog_record(7, 2, 2, 111, 222, 333)", 313),\\n        ]\\n\\n        covered_codes = set()\\n        for idx, (name, gs_expr, expected) in enumerate(cases):\\n            got = compile_and_eval(base_src, tmpdir, f"case_{idx:02d}_{name}", gs_expr)\\n            if got != expected:\\n                failed += 1\\n                print(f"FAIL {name}: gs={got} expected={expected}", file=sys.stderr)\\n            else:\\n                passed += 1\\n                if expected in range(301, 314):\\n                    covered_codes.add(expected)\\n\\n        expected_codes = set(range(301, 314))\\n        missing_codes = sorted(expected_codes - covered_codes)\\n        assert not missing_codes, f"Missing fail-closed error codes in parity matrix: {missing_codes}"\\n        assert failed == 0, f"Parity failures: {failed}"\\n\\n        print(\\n            f"PARITY_PASS={passed}/{passed + failed} FAIL={failed} "\\n            f"CODES_301_313={len(covered_codes)}/13 "\\n            f"DET=true INTERP=0 DYN_SEC=0 NEEDED=0 "\\n            f"BASE_SIZE={size_a} BASE_SHA={sha_a[:12]} "\\n            f"STORE_LIFECYCLE=OK(pos+idem+upd+crash_replay)"\\n        )\\n    finally:\\n        shutil.rmtree(tmpdir, ignore_errors=True)\\n        still = os.path.exists(tmpdir)\\n        print(f"TMP_LEFT={1 if still else 0}")\\n\\n\\nif __name__ == "__main__":\\n    main()\\n\', \'scripts/test-native-symstore-parity.py\', \'exec\'), _ns)\n    finally:\n        _sys.argv = _old_argv\n    raise SystemExit(0)\n\n# --- merged scripts/test-std-integration-tier2.py (--selftest-std-integration-tier2) ---\nif \'--selftest-std-integration-tier2\' in __import__(\'sys\').argv[1:]:\n    import sys as _sys\n    _old_argv = _sys.argv[:]\n    _sys.argv = [_old_argv[0]] + [a for a in _old_argv[1:] if a != \'--selftest-std-integration-tier2\']\n    _ns = {\'__name__\': \'__main__\', \'__file__\': \'scripts/test-phase3-symbol-store.py\'}\n    try:\n        exec(compile(\'#!/usr/bin/env python3\\n"""Verify pure-GS zero-libc replacements for retired Tier 2 integration/*.mjs files.\\n\\nCovers the 9 retired Tier 2 modules (wave 1):\\n  - integration/http/frontend.mjs           -> gs_http_frontend_observer.gs (SHA256SUMS + static contract)\\n  - integration/http/verify.mjs             -> gs_http_wallet_client.gs (SHA256SUMS + static contract)\\n  - integration/native-app/chromium.mjs     -> native_app_runtime_logic_gs.gs (mode=3,4,8)\\n  - integration/native-app/desktop.mjs      -> native_app_model_invariants_gs.gs (mode=0..5,8)\\n  - integration/native-app/keyed.mjs        -> native_app_keyed_order.gs (mode=0,1) + model_invariants (mode=6,7)\\n  - integration/native-app/viewport.mjs     -> native_app_runtime_logic_gs.gs (mode=0..2,8)\\n  - integration/native-app/visual-knowledge.mjs -> native_app_runtime_logic_gs.gs (mode=7,8)\\n  - integration/native-app/visual-review.mjs    -> native_app_visual_assess.gs (mode=0..3)\\n  - integration/native-app/visual-revision.mjs  -> native_app_runtime_logic_gs.gs (mode=7,8)\\n\\nBuilds temporary zero-libc ELF64 binaries strictly into /tmp/ and removes them in finally:.\\n"""\\n# --- Unified runner subcommand dispatch (ARCH-1f consolidation) ---\\ndef _gs_maybe_dispatch_embedded() -> None:\\n    import base64 as _b64, sys as _sys\\n    _EMBS = {\\n        \\\'--services\\\': \\\'IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwoiIiJWZXJpZnkgc3RkL3tuZXQsaHR0cCxrdn1fY29udHJhY3QuZ3Mgd2l0aG91dCBjb21taXR0aW5nIGFueSBkZXJpdmVkIC5lbGYgdG8gR2l0LiIiIgppbXBvcnQgaGFzaGxpYgppbXBvcnQgb3MKaW1wb3J0IHJlCmltcG9ydCBzdHJ1Y3QKaW1wb3J0IHN1YnByb2Nlc3MKZnJvbSBwYXRobGliIGltcG9ydCBQYXRoCgpST09UID0gUGF0aChfX2ZpbGVfXykucmVzb2x2ZSgpLnBhcmVudC5wYXJlbnQKU1REX0RJUiA9IFJPT1QgLyAic3RkIgpDT01QSUxFUiA9IFJPT1QgLyAic2NyaXB0cyIgLyAiZ3Mtc2VsZmhvc3QtY29tcGlsZS5zaCIKCk1PRFVMRVMgPSBbCiAgICAoIm5ldCIsIFNURF9ESVIgLyAibmV0X2NvbnRyYWN0LmdzIiksCiAgICAoImh0dHAiLCBTVERfRElSIC8gImh0dHBfY29udHJhY3QuZ3MiKSwKICAgICgia3YiLCBTVERfRElSIC8gImt2X2NvbnRyYWN0LmdzIiksCl0KCkZOX1JFID0gcmUuY29tcGlsZShyIl5ccypmblxzKyhbQS1aYS16X11bQS1aYS16MC05X10qKVxzKlwoKFteKV0qKVwpIiwgcmUuTSkKCgpkZWYgc2hhMjU2X2ZpbGUocDogUGF0aCkgLT4gc3RyOgogICAgcmV0dXJuIGhhc2hsaWIuc2hhMjU2KHAucmVhZF9ieXRlcygpKS5oZXhkaWdlc3QoKQoKCmRlZiBleHRyYWN0X2ZucyhzcmM6IHN0cikgLT4gbGlzdFt0dXBsZVtzdHIsIGludF1dOgogICAgb3V0OiBsaXN0W3R1cGxlW3N0ciwgaW50XV0gPSBbXQogICAgZm9yIG5hbWUsIHBhcmFtcyBpbiBGTl9SRS5maW5kYWxsKHNyYyk6CiAgICAgICAgYXJnYyA9IDAgaWYgbm90IHBhcmFtcy5zdHJpcCgpIGVsc2UgbGVuKFtwIGZvciBwIGluIHBhcmFtcy5zcGxpdCgiLCIpIGlmIHAuc3RyaXAoKV0pCiAgICAgICAgb3V0LmFwcGVuZCgobmFtZSwgYXJnYykpCiAgICByZXR1cm4gb3V0CgoKZGVmIGNoZWNrX25vX2NvbGxpc2lvbnMoKSAtPiBkaWN0W3N0ciwgdHVwbGVbaW50LCBpbnRdXToKICAgIGV4aXN0aW5nOiBkaWN0W3N0ciwgc3RyXSA9IHt9CiAgICBuZXdfcGF0aHMgPSB7cC5yZXNvbHZlKCkgZm9yIF8sIHAgaW4gTU9EVUxFU30KICAgIGZvciBwIGluIHNvcnRlZChTVERfRElSLmdsb2IoIiouZ3MiKSk6CiAgICAgICAgaWYgcC5yZXNvbHZlKCkgaW4gbmV3X3BhdGhzOgogICAgICAgICAgICBjb250aW51ZQogICAgICAgIGZvciBuYW1lLCBfIGluIGV4dHJhY3RfZm5zKHAucmVhZF90ZXh0KCkpOgogICAgICAgICAgICBpZiBuYW1lICE9ICJtYWluIjoKICAgICAgICAgICAgICAgIGV4aXN0aW5nW25hbWVdID0gcC5uYW1lCgogICAgc2Vlbl9uZXc6IGRpY3Rbc3RyLCBzdHJdID0ge30KICAgIHN0YXRzOiBkaWN0W3N0ciwgdHVwbGVbaW50LCBpbnRdXSA9IHt9CiAgICBmb3Iga2V5LCBwYXRoIGluIE1PRFVMRVM6CiAgICAgICAgZm5zID0gZXh0cmFjdF9mbnMocGF0aC5yZWFkX3RleHQoKSkKICAgICAgICBsb2NhbF9zZWVuOiBzZXRbc3RyXSA9IHNldCgpCiAgICAgICAgbWF4X2FyZ3MgPSAwCiAgICAgICAgZm9yIG5hbWUsIGFyZ2MgaW4gZm5zOgogICAgICAgICAgICBpZiBhcmdjID4gNjoKICAgICAgICAgICAgICAgIHJhaXNlIFJ1bnRpbWVFcnJvcihmIlRPT19NQU5ZX0FSR1M6IHtwYXRoLm5hbWV9OntuYW1lfSBoYXMge2FyZ2N9ID4gNiBhcmdzIikKICAgICAgICAgICAgbWF4X2FyZ3MgPSBtYXgobWF4X2FyZ3MsIGFyZ2MpCiAgICAgICAgICAgIGlmIG5hbWUgaW4gbG9jYWxfc2VlbjoKICAgICAgICAgICAgICAgIHJhaXNlIFJ1bnRpbWVFcnJvcihmIkxPQ0FMX0RVUF9GTjoge3BhdGgubmFtZX06e25hbWV9IikKICAgICAgICAgICAgbG9jYWxfc2Vlbi5hZGQobmFtZSkKICAgICAgICAgICAgaWYgbmFtZSAhPSAibWFpbiI6CiAgICAgICAgICAgICAgICBpZiBuYW1lIGluIGV4aXN0aW5nOgogICAgICAgICAgICAgICAgICAgIHJhaXNlIFJ1bnRpbWVFcnJvcihmIlNURF9DT0xMSVNJT046IHtwYXRoLm5hbWV9OntuYW1lfSBjb2xsaWRlcyB3aXRoIHtleGlzdGluZ1tuYW1lXX0iKQogICAgICAgICAgICAgICAgaWYgbmFtZSBpbiBzZWVuX25ldzoKICAgICAgICAgICAgICAgICAgICByYWlzZSBSdW50aW1lRXJyb3IoZiJDUk9TU19NT0RVTEVfQ09MTElTSU9OOiB7cGF0aC5uYW1lfTp7bmFtZX0gY29sbGlkZXMgd2l0aCB7c2Vlbl9uZXdbbmFtZV19IikKICAgICAgICAgICAgICAgIHNlZW5fbmV3W25hbWVdID0gcGF0aC5uYW1lCiAgICAgICAgc3RhdHNba2V5XSA9IChsZW4oZm5zKSwgbWF4X2FyZ3MpCiAgICByZXR1cm4gc3RhdHMKCgoKZGVmIHJlc29sdmVfZ2VuX2RpcigpIC0+IFBhdGg6CiAgICBmb3IgY2FuZCBpbiAoCiAgICAgICAgUk9PVCAvICIuZ3MtY2FjaGUiIC8gImNhcyIsCiAgICAgICAgUk9PVCAvICJib290c3RyYXAiIC8gInN0YWdlcyIsCiAgICAgICAgUk9PVCAvICJzZWxmaG9zdC1wdXJlLWdzIiAvICJnZW4iLAogICAgKToKICAgICAgICBpZiAoY2FuZCAvICJuYXRpdmUtc291cmNlLWludmVudG9yeS1idWlsZGVyLWxpbnV4LmVsZiIpLmlzX2ZpbGUoKToKICAgICAgICAgICAgcmV0dXJuIGNhbmQKICAgIHJldHVybiBST09UIC8gImJvb3RzdHJhcCIgLyAic3RhZ2VzIgoKCmRlZiBjb21waWxlX2dzKHNyY19wYXRoOiBQYXRoLCBvdXRfcGF0aDogUGF0aCkgLT4gTm9uZToKICAgIHJlcyA9IHN1YnByb2Nlc3MucnVuKAogICAgICAgIFsiYmFzaCIsIHN0cihDT01QSUxFUiksIHN0cihzcmNfcGF0aCksIHN0cihvdXRfcGF0aCksICItLXJlZ2lvbnMiLCAiMCIsICItLXNjYWxhcnMiLCAiNiJdLAogICAgICAgIGNhcHR1cmVfb3V0cHV0PVRydWUsCiAgICAgICAgdGV4dD1UcnVlLAogICAgICAgIGVudj17Kipvcy5lbnZpcm9uLCAiR1NfU0VMRkhPU1RfR0VOX0RJUiI6IHN0cihyZXNvbHZlX2dlbl9kaXIoKSl9LAogICAgICAgIHRpbWVvdXQ9NjAsCiAgICApCiAgICBpZiByZXMucmV0dXJuY29kZSAhPSAwOgogICAgICAgIHJhaXNlIFJ1bnRpbWVFcnJvcihmImNvbXBpbGUgZmFpbGVkIGZvciB7c3JjX3BhdGgubmFtZX06IHtyZXMuc3Rkb3V0fVxue3Jlcy5zdGRlcnJ9IikKICAgIG9zLmNobW9kKG91dF9wYXRoLCAwbzc1NSkKCgpkZWYgY2hlY2tfemVyb19saWJjKGVsZjogUGF0aCkgLT4gdHVwbGVbaW50LCBpbnQsIGludF06CiAgICBsX291dCA9IHN1YnByb2Nlc3MucnVuKFsicmVhZGVsZiIsICItbCIsIHN0cihlbGYpXSwgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwgdGV4dD1UcnVlKS5zdGRvdXQKICAgIGRfb3V0ID0gc3VicHJvY2Vzcy5ydW4oWyJyZWFkZWxmIiwgIi1kIiwgc3RyKGVsZildLCBjYXB0dXJlX291dHB1dD1UcnVlLCB0ZXh0PVRydWUpLnN0ZG91dAogICAgcmV0dXJuIGxfb3V0LmNvdW50KCJJTlRFUlAiKSwgbF9vdXQuY291bnQoIkRZTkFNSUMiKSwgZF9vdXQuY291bnQoIk5FRURFRCIpCgoKZGVmIHJ1bl9lbGYoZWxmOiBQYXRoLCBvcDogaW50LCBhOiBpbnQgPSAwLCBiOiBpbnQgPSAwLCBjOiBpbnQgPSAwLCBkOiBpbnQgPSAwLCBlOiBpbnQgPSAwKSAtPiBpbnQ6CiAgICByZXMgPSBzdWJwcm9jZXNzLnJ1bigKICAgICAgICBbc3RyKGVsZildLAogICAgICAgIGlucHV0PXN0cnVjdC5wYWNrKCI8NnEiLCBvcCwgYSwgYiwgYywgZCwgZSksCiAgICAgICAgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwKICAgICAgICBlbnY9eyJQQVRIIjogIiJ9LAogICAgICAgIHRpbWVvdXQ9MTAsCiAgICApCiAgICBpZiByZXMucmV0dXJuY29kZSAhPSAwOgogICAgICAgIHJhaXNlIFJ1bnRpbWVFcnJvcihmInVuZXhwZWN0ZWQgcmM9e3Jlcy5yZXR1cm5jb2RlfSBmb3Ige2VsZi5uYW1lfSB7KG9wLCBhLCBiLCBjLCBkLCBlKX0iKQogICAgcmV0dXJuIHN0cnVjdC51bnBhY2soIjxxIiwgcmVzLnN0ZG91dFs6OF0pWzBdCgoKZGVmIHJ1bl9uZXRfdGVzdHMoZWxmOiBQYXRoKSAtPiBpbnQ6CiAgICBjYXNlcyA9IFsKICAgICAgICAjIChvcCwgYSwgYiwgYywgZCwgZSwgZXhwZWN0ZWQpCiAgICAgICAgKDEsIDAsIDEsIDAsIDAsIDAsIDApLCAgICAjIENMT1NFRCAtPiBJTklUCiAgICAgICAgKDEsIDEsIDIsIDAsIDAsIDAsIDApLCAgICAjIElOSVQgLT4gQk9VTkQKICAgICAgICAoMSwgMiwgMywgMCwgMCwgMCwgMCksICAgICMgQk9VTkQgLT4gTElTVEVOSU5HCiAgICAgICAgKDEsIDQsIDUsIDAsIDAsIDAsIDApLCAgICAjIENPTk5FQ1RJTkcgLT4gRVNUQUJMSVNIRUQKICAgICAgICAoMSwgNSwgNiwgMCwgMCwgMCwgMCksICAgICMgRVNUQUJMSVNIRUQgLT4gRFJBSU5JTkcKICAgICAgICAoMSwgNiwgMCwgMCwgMCwgMCwgMCksICAgICMgRFJBSU5JTkcgLT4gQ0xPU0VECiAgICAgICAgKDEsIDcsIDAsIDAsIDAsIDAsIDApLCAgICAjIEVSUk9SIC0+IENMT1NFRAogICAgICAgICgxLCAwLCA1LCAwLCAwLCAwLCAzMDIpLCAgIyBpbGxlZ2FsIENMT1NFRCAtPiBFU1RBQkxJU0hFRAogICAgICAgICgxLCA3LCAzLCAwLCAwLCAwLCAzMDIpLCAgIyBpbGxlZ2FsIEVSUk9SIC0+IExJU1RFTklORwogICAgICAgICgxLCA5LCAwLCAwLCAwLCAwLCAzMDIpLCAgIyBpbnZhbGlkIHN0YXRlCiAgICAgICAgKDIsIDEsIDAsIDY0LCAwLCAwLCAwKSwgICAjIFVuaXggdmFsaWQKICAgICAgICAoMiwgMiwgODA4MCwgNCwgMCwgMCwgMCksICMgSVB2NCB2YWxpZAogICAgICAgICgyLCAzLCA0NDMsIDE2LCAwLCAwLCAwKSwgIyBJUHY2IHZhbGlkCiAgICAgICAgKDIsIDQsIDgwLCA0LCAwLCAwLCAzMDEpLCAjIGludmFsaWQgZmFtaWx5CiAgICAgICAgKDIsIDEsIDgwLCAxNiwgMCwgMCwgMzAzKSwjIFVuaXggbm9uLXplcm8gcG9ydAogICAgICAgICgyLCAyLCAwLCA0LCAwLCAwLCAzMDMpLCAgIyBUQ1AgcG9ydCAwCiAgICAgICAgKDIsIDIsIDcwMDAwLCA0LCAwLCAwLCAzMDMpLAogICAgICAgICgyLCAyLCA4MCwgMTYsIDAsIDAsIDMwNSksIyBJUHY0IHdyb25nIGxlbgogICAgICAgICgyLCAzLCA4MCwgNCwgMCwgMCwgMzA1KSwgIyBJUHY2IHdyb25nIGxlbgogICAgICAgICgyLCAxLCAwLCAyMDAsIDAsIDAsIDMwNSksIyBVbml4IHBhdGggdG9vIGxvbmcKICAgICAgICAoMiwgMiwgODAsIDQsIDEsIDAsIDMwOCksICMgZm9yYmlkZGVuIGZsYWcKICAgICAgICAoMywgMSwgMCwgMCwgMCwgMCwgMCksICAgICMgVW5peCBNVFUgMAogICAgICAgICgzLCAyLCAxNTAwLCAwLCAwLCAwLCAwKSwgIyBJUHY0IE1UVQogICAgICAgICgzLCAyLCA1NzUsIDAsIDAsIDAsIDMwNCksIyBJUHY0IE1UVSB0b28gc21hbGwKICAgICAgICAoMywgMywgMTI4MCwgMCwgMCwgMCwgMCksICMgSVB2NiBtaW4gTVRVCiAgICAgICAgKDMsIDMsIDEyMDAsIDAsIDAsIDAsIDMwNCksCiAgICAgICAgKDQsIDEwLCAxMDAsIDEwMDAsIDAsIDAsIDApLCAgICMgT0sKICAgICAgICAoNCwgODAsIDEwMCwgMTAwMCwgMCwgMCwgMSksICAgIyBTSEVEX1NPRlQKICAgICAgICAoNCwgMTAwLCAxMDAsIDEwMDAsIDAsIDAsIDIpLCAgIyBSRUpFQ1RfSEFSRAogICAgICAgICg0LCAxMCwgMCwgMTAwMCwgMCwgMCwgMzA2KSwgICAjIGJhZCBxdWV1ZV9tYXgKICAgICAgICAoNCwgMTAsIDUwMDAsIDEwMDAsIDAsIDAsIDMwNiksCiAgICAgICAgKDQsIDEwLCAxMDAsIC0xLCAwLCAwLCAwKSwgICAgICMgaW5maW5pdGUgdGltZW91dCBPSwogICAgICAgICg0LCAxMCwgMTAwLCAtMiwgMCwgMCwgMzA3KSwgICAjIGJhZCB0aW1lb3V0CiAgICAgICAgKDQsIDEwLCAxMDAsIDEwMCwgMSwgMCwgMzA4KSwgICMgYmFkIGZsYWcKICAgICAgICAoNSwgMTI3LCAwLCAwLCAxLCA4MDgwLCAwKSwgICAgIyB2YWxpZCBJUHY0K3BvcnQKICAgICAgICAoNSwgMjU2LCAwLCAwLCAxLCA4MDgwLCAzMDgpLCAgIyBpbnZhbGlkIG9jdGV0CiAgICAgICAgKDUsIDEyNywgMCwgMCwgMSwgMCwgMzAzKSwgICAgICMgaW52YWxpZCBwb3J0CiAgICAgICAgKDYsIDQyLCAwLCAwLCAwLCAwLCAwKSwgICAgICAgICMgc2VsZnRlc3QKICAgICAgICAoOTksIDAsIDAsIDAsIDAsIDAsIDM5OSksICAgICAgIyB1bmtub3duIG9wCiAgICBdCiAgICBmb3Igb3AsIGEsIGIsIGMsIGQsIGUsIGV4cCBpbiBjYXNlczoKICAgICAgICBnb3QgPSBydW5fZWxmKGVsZiwgb3AsIGEsIGIsIGMsIGQsIGUpCiAgICAgICAgaWYgZ290ICE9IGV4cDoKICAgICAgICAgICAgcmFpc2UgUnVudGltZUVycm9yKGYiTkVUIEZBSUwgeyhvcCwgYSwgYiwgYywgZCwgZSl9OiBnb3Q9e2dvdH0gZXhwPXtleHB9IikKICAgIHJldHVybiBsZW4oY2FzZXMpCgoKZGVmIHJ1bl9odHRwX3Rlc3RzKGVsZjogUGF0aCkgLT4gaW50OgogICAgY2FzZXMgPSBbCiAgICAgICAgKDEsIDEsIDExLCAxNiwgMCwgMCwgMCksICAgICAgIyBHRVQgSFRUUC8xLjEKICAgICAgICAoMSwgMywgMTAsIDMyLCAwLCAwLCAwKSwgICAgICAjIFBPU1QgSFRUUC8xLjAKICAgICAgICAoMSwgMCwgMTEsIDE2LCAwLCAwLCA0MDEpLCAgICAjIGJhZCBtZXRob2QKICAgICAgICAoMSwgOCwgMTEsIDE2LCAwLCAwLCA0MDEpLAogICAgICAgICgxLCAxLCAyMCwgMTYsIDAsIDAsIDQwMiksICAgICMgYmFkIHZlcnNpb24KICAgICAgICAoMSwgMSwgMTEsIDAsIDAsIDAsIDQwMyksICAgICAjIGVtcHR5IHRhcmdldAogICAgICAgICgxLCAxLCAxMSwgOTAwMCwgMCwgMCwgNDAzKSwgICMgb3ZlcnNpemVkIHRhcmdldAogICAgICAgICgxLCAxLCAxMSwgMTYsIDEsIDAsIDQwMyksICAgICMgYmFkIHRhcmdldCBmbGFncwogICAgICAgICgyLCAxMiwgMTAyNCwgMCwgMCwgMCwgMCksICAgICMgdmFsaWQgaGVhZGVycwogICAgICAgICgyLCAxMiwgMTAyNCwgMSwgMCwgMCwgNDA1KSwgICMgaGVhZGVyIGluamVjdGlvbiBmbGFnCiAgICAgICAgKDIsIDEwMSwgMTAyNCwgMCwgMCwgMCwgNDA0KSwgIyB0b28gbWFueSBoZWFkZXJzCiAgICAgICAgKDIsIDEwLCA0MDAwMCwgMCwgMCwgMCwgNDA0KSwgIyBoZWFkZXIgYnl0ZXMgZXhjZWVkZWQKICAgICAgICAoMywgMCwgMCwgMCwgMCwgMCwgMCksICAgICAgICAjIG5vIGJvZHkgZnJhbWluZwogICAgICAgICgzLCAxLCAxLCAxMjgsIDAsIDAsIDApLCAgICAgICMgdmFsaWQgQ0wKICAgICAgICAoMywgMCwgMCwgMCwgMSwgMSwgMCksICAgICAgICAjIHZhbGlkIFRFOiBjaHVua2VkCiAgICAgICAgKDMsIDEsIDEsIDEyOCwgMSwgMSwgNDA2KSwgICAgIyBzbXVnZ2xpbmc6IENMK1RFCiAgICAgICAgKDMsIDEsIDIsIDEyOCwgMCwgMCwgNDA2KSwgICAgIyBzbXVnZ2xpbmc6IGR1cGxpY2F0ZSBDTAogICAgICAgICgzLCAxLCAxLCAtNSwgMCwgMCwgNDA2KSwgICAgICMgbmVnYXRpdmUgQ0wKICAgICAgICAoMywgMCwgMCwgMCwgMSwgMiwgNDA2KSwgICAgICAjIGludmFsaWQgVEUgbW9kZQogICAgICAgICgzLCAwLCAxLCAwLCAwLCAwLCA0MDYpLCAgICAgICMgaW5jb25zaXN0ZW50IGNsX2NvdW50CiAgICAgICAgKDQsIDMsIDIwNDgsIDgxOTIsIDAsIDAsIDApLCAgIyBQT1NUIGJvZHkgT0sKICAgICAgICAoNCwgMSwgMCwgODE5MiwgMCwgMCwgMCksICAgICAjIEdFVCBlbXB0eSBib2R5IE9LCiAgICAgICAgKDQsIDEsIDE2LCA4MTkyLCAwLCAwLCA0MDcpLCAgIyBHRVQgbm9uLWVtcHR5IGJvZHkKICAgICAgICAoNCwgMywgOTAwMCwgODE5MiwgMCwgMCwgNDA3KSwjIGJvZHkgPiBtYXgKICAgICAgICAoNCwgMywgMTAsIDgxOTIsIDEsIDAsIDQwNSksICAjIGZvcmJpZGRlbiBmbGFnCiAgICAgICAgKDUsIDIwMCwgMSwgMCwgMCwgMCwgMCksICAgICAgIyAyMDAgd2l0aCBib2R5CiAgICAgICAgKDUsIDIwNCwgMCwgMCwgMCwgMCwgMCksICAgICAgIyAyMDQgbm8gYm9keQogICAgICAgICg1LCAyMDQsIDEsIDAsIDAsIDAsIDQwOCksICAgICMgMjA0IHdpdGggYm9keQogICAgICAgICg1LCAzMDQsIDEsIDAsIDAsIDAsIDQwOCksICAgICMgMzA0IHdpdGggYm9keQogICAgICAgICg1LCAxMDEsIDEsIDAsIDAsIDAsIDQwOCksICAgICMgMXh4IHdpdGggYm9keQogICAgICAgICg1LCAyMDAsIDEsIDEsIDAsIDAsIDQwOCksICAgICMgSEVBRCB3aXRoIGJvZHkKICAgICAgICAoNSwgOTksIDAsIDAsIDAsIDAsIDQwOCksICAgICAjIGludmFsaWQgc3RhdHVzCiAgICAgICAgKDUsIDYwMCwgMCwgMCwgMCwgMCwgNDA4KSwKICAgICAgICAoNiwgNDIsIDAsIDAsIDAsIDAsIDApLCAgICAgICAjIHNlbGZ0ZXN0CiAgICAgICAgKDk5LCAwLCAwLCAwLCAwLCAwLCA0OTkpLCAgICAgIyB1bmtub3duIG9wCiAgICBdCiAgICBmb3Igb3AsIGEsIGIsIGMsIGQsIGUsIGV4cCBpbiBjYXNlczoKICAgICAgICBnb3QgPSBydW5fZWxmKGVsZiwgb3AsIGEsIGIsIGMsIGQsIGUpCiAgICAgICAgaWYgZ290ICE9IGV4cDoKICAgICAgICAgICAgcmFpc2UgUnVudGltZUVycm9yKGYiSFRUUCBGQUlMIHsob3AsIGEsIGIsIGMsIGQsIGUpfTogZ290PXtnb3R9IGV4cD17ZXhwfSIpCiAgICByZXR1cm4gbGVuKGNhc2VzKQoKCmRlZiBydW5fa3ZfdGVzdHMoZWxmOiBQYXRoKSAtPiBpbnQ6CiAgICBNQUdJQyA9IDExOTY2NDExMTAgICMgMHg0NzUzNEI1NiAiR1NLViIKICAgIGNhc2VzID0gWwogICAgICAgICgxLCBNQUdJQywgMSwgMSwgMCwgMCwgMCksICAgICAgIyBHRVQgaGVhZGVyCiAgICAgICAgKDEsIE1BR0lDLCAxLCAyLCAwLCAwLCAwKSwgICAgICAjIFBVVCBoZWFkZXIKICAgICAgICAoMSwgTUFHSUMsIDEsIDMsIDAsIDAsIDApLCAgICAgICMgREVMIGhlYWRlcgogICAgICAgICgxLCBNQUdJQywgMSwgNCwgMCwgMCwgMCksICAgICAgIyBTQ0FOIGhlYWRlcgogICAgICAgICgxLCAxMjM0NSwgMSwgMiwgMCwgMCwgNTAxKSwgICAgIyBiYWQgbWFnaWMKICAgICAgICAoMSwgTUFHSUMsIDIsIDIsIDAsIDAsIDUwMiksICAgICMgYmFkIHZlcnNpb24KICAgICAgICAoMSwgTUFHSUMsIDEsIDUsIDAsIDAsIDUwMyksICAgICMgYmFkIG9wCiAgICAgICAgKDEsIE1BR0lDLCAxLCAyLCAxLCAwLCA1MDMpLCAgICAjIGJhZCBmbGFncwogICAgICAgICgyLCAyLCAxNiwgNjQsIDEwNCwgMCwgMCksICAgICAgIyBQVVQgZXhhY3QgZml0ICgyNCsxNis2NCkKICAgICAgICAoMiwgMSwgMTYsIDAsIDQwLCAwLCAwKSwgICAgICAgICMgR0VUIGV4YWN0IGZpdAogICAgICAgICgyLCAzLCAxNiwgMCwgNDAsIDAsIDApLCAgICAgICAgIyBERUwgZXhhY3QgZml0CiAgICAgICAgKDIsIDEsIDE2LCAxLCA2MCwgMCwgNTA0KSwgICAgICAjIEdFVCBub24temVybyB2YWwKICAgICAgICAoMiwgMywgMTYsIDEsIDYwLCAwLCA1MDQpLCAgICAgICMgREVMIG5vbi16ZXJvIHZhbAogICAgICAgICgyLCAyLCAwLCA2NCwgMTAwLCAwLCA1MDQpLCAgICAgIyBlbXB0eSBrZXkKICAgICAgICAoMiwgMiwgNTAwMCwgNjQsIDgwMDAsIDAsIDUwNCksICMga2V5IHRvbyBsb25nCiAgICAgICAgKDIsIDIsIDE2LCA2NCwgMTAzLCAwLCA1MDYpLCAgICAjIHRydW5jYXRlZCBmcmFtZQogICAgICAgICgzLCA5OTk5LCA5OTk5LCAxMCwgMTEsIDAsIDApLCAgIyB2YWxpZCBDUkMgJiBzZXEKICAgICAgICAoMywgOTk5OSwgODg4OCwgMTAsIDExLCAwLCA1MDUpLCMgQ1JDIG1pc21hdGNoCiAgICAgICAgKDMsIDAsIDAsIDEwLCAxMSwgMCwgNTA1KSwgICAgICAjIHplcm8gQ1JDCiAgICAgICAgKDMsIDk5OTksIDk5OTksIDEwLCAxMCwgMCwgNTA4KSwjIG5vbi1tb25vdG9uaWMgc2VxCiAgICAgICAgKDMsIDk5OTksIDk5OTksIDEwLCA5LCAwLCA1MDgpLCAjIHJlZ3Jlc3NlZCBzZXEKICAgICAgICAoNCwgMCwgMTAwLCA2NTUzNiwgMCwgMCwgMCksICAgICMgdmFsaWQgU0NBTgogICAgICAgICg0LCAwLCAwLCA2NTUzNiwgMCwgMCwgNTA0KSwgICAgIyBsaW1pdCAwCiAgICAgICAgKDQsIDAsIDIwMDAwLCA2NTUzNiwgMCwgMCwgNTA0KSwjIGxpbWl0ID4gbWF4CiAgICAgICAgKDQsIDAsIDEwMCwgMCwgMCwgMCwgNTA0KSwgICAgICAjIG1heF9ieXRlcyAwCiAgICAgICAgKDQsIDAsIDEwMCwgNjU1MzYsIDEsIDAsIDUwMyksICAjIGJhZCBmbGFncwogICAgICAgICg1LCAwLCAxLCAwLCAwLCAwLCAwKSwgICAgICAgICAgIyBJRExFIC0+IFJFQ09WRVJJTkcKICAgICAgICAoNSwgMSwgMiwgMCwgMCwgMCwgMCksICAgICAgICAgICMgUkVDT1ZFUklORyAtPiBSRVBMQVlJTkcKICAgICAgICAoNSwgMiwgMywgMCwgMCwgMCwgMCksICAgICAgICAgICMgUkVQTEFZSU5HIC0+IEFDVElWRQogICAgICAgICg1LCAzLCA0LCAwLCAwLCAwLCAwKSwgICAgICAgICAgIyBBQ1RJVkUgLT4gQ09NUEFDVElORwogICAgICAgICg1LCA0LCA1LCAwLCAwLCAwLCAwKSwgICAgICAgICAgIyBDT01QQUNUSU5HIC0+IEZMVVNISU5HCiAgICAgICAgKDUsIDUsIDMsIDAsIDAsIDAsIDApLCAgICAgICAgICAjIEZMVVNISU5HIC0+IEFDVElWRQogICAgICAgICg1LCA2LCAxLCAwLCAwLCAwLCAwKSwgICAgICAgICAgIyBDT1JSVVBUIC0+IFJFQ09WRVJJTkcKICAgICAgICAoNSwgMCwgMywgMCwgMCwgMCwgNTA3KSwgICAgICAgICMgaWxsZWdhbCBJRExFIC0+IEFDVElWRQogICAgICAgICg1LCA2LCAzLCAwLCAwLCAwLCA1MDcpLCAgICAgICAgIyBpbGxlZ2FsIENPUlJVUFQgLT4gQUNUSVZFCiAgICAgICAgKDUsIDksIDAsIDAsIDAsIDAsIDUwNyksICAgICAgICAjIGludmFsaWQgc3RhdGUKICAgICAgICAoNiwgNDIsIDAsIDAsIDAsIDAsIDApLCAgICAgICAgICMgc2VsZnRlc3QKICAgICAgICAoOTksIDAsIDAsIDAsIDAsIDAsIDU5OSksICAgICAgICMgdW5rbm93biBvcAogICAgXQogICAgZm9yIG9wLCBhLCBiLCBjLCBkLCBlLCBleHAgaW4gY2FzZXM6CiAgICAgICAgZ290ID0gcnVuX2VsZihlbGYsIG9wLCBhLCBiLCBjLCBkLCBlKQogICAgICAgIGlmIGdvdCAhPSBleHA6CiAgICAgICAgICAgIHJhaXNlIFJ1bnRpbWVFcnJvcihmIktWIEZBSUwgeyhvcCwgYSwgYiwgYywgZCwgZSl9OiBnb3Q9e2dvdH0gZXhwPXtleHB9IikKICAgIHJldHVybiBsZW4oY2FzZXMpCgoKZGVmIG1haW4oKSAtPiBOb25lOgogICAgdG1wX2ZpbGVzOiBsaXN0W1BhdGhdID0gW10KICAgIHRyeToKICAgICAgICBzdGF0cyA9IGNoZWNrX25vX2NvbGxpc2lvbnMoKQogICAgICAgIHJ1bm5lcnMgPSB7CiAgICAgICAgICAgICJuZXQiOiBydW5fbmV0X3Rlc3RzLAogICAgICAgICAgICAiaHR0cCI6IHJ1bl9odHRwX3Rlc3RzLAogICAgICAgICAgICAia3YiOiBydW5fa3ZfdGVzdHMsCiAgICAgICAgfQogICAgICAgIHRvdGFsX3Rlc3RzID0gMAogICAgICAgIGZvciBrZXksIHNyY19wYXRoIGluIE1PRFVMRVM6CiAgICAgICAgICAgIGVsZjEgPSBQYXRoKGYiL3RtcC9nc19zdmNfe2tleX0uZWxmIikKICAgICAgICAgICAgZWxmMiA9IFBhdGgoZiIvdG1wL2dzX3N2Y197a2V5fV9kZXQuZWxmIikKICAgICAgICAgICAgdG1wX2ZpbGVzLmV4dGVuZChbZWxmMSwgZWxmMl0pCgogICAgICAgICAgICBjb21waWxlX2dzKHNyY19wYXRoLCBlbGYxKQogICAgICAgICAgICBjb21waWxlX2dzKHNyY19wYXRoLCBlbGYyKQogICAgICAgICAgICBoMSwgaDIgPSBzaGEyNTZfZmlsZShlbGYxKSwgc2hhMjU2X2ZpbGUoZWxmMikKICAgICAgICAgICAgaWYgaDEgIT0gaDI6CiAgICAgICAgICAgICAgICByYWlzZSBSdW50aW1lRXJyb3IoZiJOT05fREVUIGZvciB7a2V5fToge2gxfSAhPSB7aDJ9IikKICAgICAgICAgICAgaSwgZCwgbiA9IGNoZWNrX3plcm9fbGliYyhlbGYxKQogICAgICAgICAgICBpZiAoaSwgZCwgbikgIT0gKDAsIDAsIDApOgogICAgICAgICAgICAgICAgcmFpc2UgUnVudGltZUVycm9yKGYiTk9UX1pFUk9fTElCQyBmb3Ige2tleX06IElOVEVSUD17aX0gRFlOPXtkfSBORUVERUQ9e259IikKCiAgICAgICAgICAgIHBhc3NlZCA9IHJ1bm5lcnNba2V5XShlbGYxKQogICAgICAgICAgICB0b3RhbF90ZXN0cyArPSBwYXNzZWQKICAgICAgICAgICAgZm5fY291bnQsIG1heF9hcmdzID0gc3RhdHNba2V5XQogICAgICAgICAgICBwcmludCgKICAgICAgICAgICAgICAgIGYie2tleS51cHBlcigpfTogRk5fQ09VTlQ9e2ZuX2NvdW50fSBNQVhfQVJHUz17bWF4X2FyZ3N9ICIKICAgICAgICAgICAgICAgIGYiRUxGX0JZVEVTPXtlbGYxLnN0YXQoKS5zdF9zaXplfSBTSEEyNTY9e2gxWzoxMl19ICIKICAgICAgICAgICAgICAgIGYiREVUPXRydWUgSU5URVJQPXtpfSBEWU5fU0VDPXtkfSBORUVERUQ9e259IFRFU1RTPXtwYXNzZWR9L3twYXNzZWR9IFBBU1MiCiAgICAgICAgICAgICkKCiAgICAgICAgcHJpbnQoZiJTVU1NQVJZOiBNT0RVTEVTPTMvMyBDT0xMSVNJT05TPTAgVE9UQUxfVEVTVFM9e3RvdGFsX3Rlc3RzfS97dG90YWxfdGVzdHN9IFBBU1MiKQogICAgZmluYWxseToKICAgICAgICBmb3IgcCBpbiB0bXBfZmlsZXM6CiAgICAgICAgICAgIGlmIHAuZXhpc3RzKCk6CiAgICAgICAgICAgICAgICBwLnVubGluaygpCgoKaWYgX19uYW1lX18gPT0gIl9fbWFpbl9fIjoKICAgIG1haW4oKQo=\\\',\\n        \\\'--service-stack\\\': \\\'IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwoiIiJWZXJpZnkgc3RkL3NlcnZpY2VfZXJyb3IuZ3MgYW5kIHN0ZC9zZXJ2aWNlX2ZyYW1lLmdzIHdpdGhvdXQgY29tbWl0dGluZyBhbnkgLmVsZiB0byBHaXQuIiIiCmltcG9ydCBoYXNobGliCmltcG9ydCBvcwppbXBvcnQgcmUKaW1wb3J0IHN0cnVjdAppbXBvcnQgc3VicHJvY2Vzcwpmcm9tIHBhdGhsaWIgaW1wb3J0IFBhdGgKClJPT1QgPSBQYXRoKF9fZmlsZV9fKS5yZXNvbHZlKCkucGFyZW50LnBhcmVudApTVERfRElSID0gUk9PVCAvICJzdGQiCkNPTVBJTEVSID0gUk9PVCAvICJzY3JpcHRzIiAvICJncy1zZWxmaG9zdC1jb21waWxlLnNoIgoKTU9EVUxFUyA9IFsKICAgICgic2VydmljZV9lcnJvciIsIFNURF9ESVIgLyAic2VydmljZV9lcnJvci5ncyIpLAogICAgKCJzZXJ2aWNlX2ZyYW1lIiwgU1REX0RJUiAvICJzZXJ2aWNlX2ZyYW1lLmdzIiksCl0KCkZOX1JFID0gcmUuY29tcGlsZShyIl5ccypmblxzKyhbQS1aYS16X11bQS1aYS16MC05X10qKVxzKlwoKFteKV0qKVwpIiwgcmUuTSkKCgpkZWYgc2hhMjU2X2ZpbGUocDogUGF0aCkgLT4gc3RyOgogICAgcmV0dXJuIGhhc2hsaWIuc2hhMjU2KHAucmVhZF9ieXRlcygpKS5oZXhkaWdlc3QoKQoKCmRlZiBleHRyYWN0X2ZucyhzcmM6IHN0cikgLT4gbGlzdFt0dXBsZVtzdHIsIGludF1dOgogICAgb3V0OiBsaXN0W3R1cGxlW3N0ciwgaW50XV0gPSBbXQogICAgZm9yIG5hbWUsIHBhcmFtcyBpbiBGTl9SRS5maW5kYWxsKHNyYyk6CiAgICAgICAgYXJnYyA9IDAgaWYgbm90IHBhcmFtcy5zdHJpcCgpIGVsc2UgbGVuKFtwIGZvciBwIGluIHBhcmFtcy5zcGxpdCgiLCIpIGlmIHAuc3RyaXAoKV0pCiAgICAgICAgb3V0LmFwcGVuZCgobmFtZSwgYXJnYykpCiAgICByZXR1cm4gb3V0CgoKZGVmIGNoZWNrX25vX2NvbGxpc2lvbnMoKSAtPiBkaWN0W3N0ciwgdHVwbGVbaW50LCBpbnRdXToKICAgIGV4aXN0aW5nOiBkaWN0W3N0ciwgc3RyXSA9IHt9CiAgICBuZXdfcGF0aHMgPSB7cC5yZXNvbHZlKCkgZm9yIF8sIHAgaW4gTU9EVUxFU30KICAgIGZvciBwIGluIHNvcnRlZChTVERfRElSLmdsb2IoIiouZ3MiKSk6CiAgICAgICAgaWYgcC5yZXNvbHZlKCkgaW4gbmV3X3BhdGhzOgogICAgICAgICAgICBjb250aW51ZQogICAgICAgIGZvciBuYW1lLCBfIGluIGV4dHJhY3RfZm5zKHAucmVhZF90ZXh0KCkpOgogICAgICAgICAgICBpZiBuYW1lICE9ICJtYWluIjoKICAgICAgICAgICAgICAgIGV4aXN0aW5nW25hbWVdID0gcC5uYW1lCgogICAgc2Vlbl9uZXc6IGRpY3Rbc3RyLCBzdHJdID0ge30KICAgIHN0YXRzOiBkaWN0W3N0ciwgdHVwbGVbaW50LCBpbnRdXSA9IHt9CiAgICBmb3Iga2V5LCBwYXRoIGluIE1PRFVMRVM6CiAgICAgICAgZm5zID0gZXh0cmFjdF9mbnMocGF0aC5yZWFkX3RleHQoKSkKICAgICAgICBsb2NhbF9zZWVuOiBzZXRbc3RyXSA9IHNldCgpCiAgICAgICAgbWF4X2FyZ3MgPSAwCiAgICAgICAgZm9yIG5hbWUsIGFyZ2MgaW4gZm5zOgogICAgICAgICAgICBpZiBhcmdjID4gNjoKICAgICAgICAgICAgICAgIHJhaXNlIFJ1bnRpbWVFcnJvcihmIlRPT19NQU5ZX0FSR1M6IHtwYXRoLm5hbWV9OntuYW1lfSBoYXMge2FyZ2N9ID4gNiBhcmdzIikKICAgICAgICAgICAgbWF4X2FyZ3MgPSBtYXgobWF4X2FyZ3MsIGFyZ2MpCiAgICAgICAgICAgIGlmIG5hbWUgaW4gbG9jYWxfc2VlbjoKICAgICAgICAgICAgICAgIHJhaXNlIFJ1bnRpbWVFcnJvcihmIkxPQ0FMX0RVUF9GTjoge3BhdGgubmFtZX06e25hbWV9IikKICAgICAgICAgICAgbG9jYWxfc2Vlbi5hZGQobmFtZSkKICAgICAgICAgICAgaWYgbmFtZSAhPSAibWFpbiI6CiAgICAgICAgICAgICAgICBpZiBuYW1lIGluIGV4aXN0aW5nOgogICAgICAgICAgICAgICAgICAgIHJhaXNlIFJ1bnRpbWVFcnJvcihmIlNURF9DT0xMSVNJT046IHtwYXRoLm5hbWV9OntuYW1lfSBjb2xsaWRlcyB3aXRoIHtleGlzdGluZ1tuYW1lXX0iKQogICAgICAgICAgICAgICAgaWYgbmFtZSBpbiBzZWVuX25ldzoKICAgICAgICAgICAgICAgICAgICByYWlzZSBSdW50aW1lRXJyb3IoZiJDUk9TU19NT0RVTEVfQ09MTElTSU9OOiB7cGF0aC5uYW1lfTp7bmFtZX0gY29sbGlkZXMgd2l0aCB7c2Vlbl9uZXdbbmFtZV19IikKICAgICAgICAgICAgICAgIHNlZW5fbmV3W25hbWVdID0gcGF0aC5uYW1lCiAgICAgICAgc3RhdHNba2V5XSA9IChsZW4oZm5zKSwgbWF4X2FyZ3MpCiAgICByZXR1cm4gc3RhdHMKCgoKZGVmIHJlc29sdmVfZ2VuX2RpcigpIC0+IFBhdGg6CiAgICBmb3IgY2FuZCBpbiAoCiAgICAgICAgUk9PVCAvICIuZ3MtY2FjaGUiIC8gImNhcyIsCiAgICAgICAgUk9PVCAvICJib290c3RyYXAiIC8gInN0YWdlcyIsCiAgICAgICAgUk9PVCAvICJzZWxmaG9zdC1wdXJlLWdzIiAvICJnZW4iLAogICAgKToKICAgICAgICBpZiAoY2FuZCAvICJuYXRpdmUtc291cmNlLWludmVudG9yeS1idWlsZGVyLWxpbnV4LmVsZiIpLmlzX2ZpbGUoKToKICAgICAgICAgICAgcmV0dXJuIGNhbmQKICAgIHJldHVybiBST09UIC8gImJvb3RzdHJhcCIgLyAic3RhZ2VzIgoKCmRlZiBjb21waWxlX2dzKHNyY19wYXRoOiBQYXRoLCBvdXRfcGF0aDogUGF0aCkgLT4gTm9uZToKICAgIHJlcyA9IHN1YnByb2Nlc3MucnVuKAogICAgICAgIFsiYmFzaCIsIHN0cihDT01QSUxFUiksIHN0cihzcmNfcGF0aCksIHN0cihvdXRfcGF0aCksICItLXJlZ2lvbnMiLCAiMCIsICItLXNjYWxhcnMiLCAiNiJdLAogICAgICAgIGNhcHR1cmVfb3V0cHV0PVRydWUsCiAgICAgICAgdGV4dD1UcnVlLAogICAgICAgIGVudj17Kipvcy5lbnZpcm9uLCAiR1NfU0VMRkhPU1RfR0VOX0RJUiI6IHN0cihyZXNvbHZlX2dlbl9kaXIoKSl9LAogICAgICAgIHRpbWVvdXQ9NjAsCiAgICApCiAgICBpZiByZXMucmV0dXJuY29kZSAhPSAwOgogICAgICAgIHJhaXNlIFJ1bnRpbWVFcnJvcihmImNvbXBpbGUgZmFpbGVkIGZvciB7c3JjX3BhdGgubmFtZX06IHtyZXMuc3Rkb3V0fVxue3Jlcy5zdGRlcnJ9IikKICAgIG9zLmNobW9kKG91dF9wYXRoLCAwbzc1NSkKCgpkZWYgY2hlY2tfemVyb19saWJjKGVsZjogUGF0aCkgLT4gdHVwbGVbaW50LCBpbnQsIGludF06CiAgICBsX291dCA9IHN1YnByb2Nlc3MucnVuKFsicmVhZGVsZiIsICItbCIsIHN0cihlbGYpXSwgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwgdGV4dD1UcnVlKS5zdGRvdXQKICAgIGRfb3V0ID0gc3VicHJvY2Vzcy5ydW4oWyJyZWFkZWxmIiwgIi1kIiwgc3RyKGVsZildLCBjYXB0dXJlX291dHB1dD1UcnVlLCB0ZXh0PVRydWUpLnN0ZG91dAogICAgcmV0dXJuIGxfb3V0LmNvdW50KCJJTlRFUlAiKSwgbF9vdXQuY291bnQoIkRZTkFNSUMiKSwgZF9vdXQuY291bnQoIk5FRURFRCIpCgoKZGVmIHJ1bl9lbGYoZWxmOiBQYXRoLCBvcDogaW50LCBhOiBpbnQgPSAwLCBiOiBpbnQgPSAwLCBjOiBpbnQgPSAwLCBkOiBpbnQgPSAwLCBlOiBpbnQgPSAwKSAtPiBpbnQ6CiAgICByZXMgPSBzdWJwcm9jZXNzLnJ1bigKICAgICAgICBbc3RyKGVsZildLAogICAgICAgIGlucHV0PXN0cnVjdC5wYWNrKCI8NnEiLCBvcCwgYSwgYiwgYywgZCwgZSksCiAgICAgICAgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwKICAgICAgICBlbnY9eyJQQVRIIjogIiJ9LAogICAgICAgIHRpbWVvdXQ9MTAsCiAgICApCiAgICBpZiByZXMucmV0dXJuY29kZSAhPSAwOgogICAgICAgIHJhaXNlIFJ1bnRpbWVFcnJvcihmInVuZXhwZWN0ZWQgcmM9e3Jlcy5yZXR1cm5jb2RlfSBmb3Ige2VsZi5uYW1lfSB7KG9wLCBhLCBiLCBjLCBkLCBlKX0iKQogICAgcmV0dXJuIHN0cnVjdC51bnBhY2soIjxxIiwgcmVzLnN0ZG91dFs6OF0pWzBdCgoKZGVmIHJ1bl9lbGZfcmMoZWxmOiBQYXRoLCBvcDogaW50LCBhOiBpbnQgPSAwLCBiOiBpbnQgPSAwLCBjOiBpbnQgPSAwLCBkOiBpbnQgPSAwLCBlOiBpbnQgPSAwKSAtPiBpbnQ6CiAgICByZXMgPSBzdWJwcm9jZXNzLnJ1bigKICAgICAgICBbc3RyKGVsZildLAogICAgICAgIGlucHV0PXN0cnVjdC5wYWNrKCI8NnEiLCBvcCwgYSwgYiwgYywgZCwgZSksCiAgICAgICAgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwKICAgICAgICBlbnY9eyJQQVRIIjogIiJ9LAogICAgICAgIHRpbWVvdXQ9MTAsCiAgICApCiAgICByZXR1cm4gcmVzLnJldHVybmNvZGUKCgpkZWYgcnVuX2Vycm9yX3Rlc3RzKGVsZjogUGF0aCkgLT4gaW50OgogICAgY2FzZXMgPSBbCiAgICAgICAgIyBvcCAxOiBzZXJyX2RvbWFpbgogICAgICAgICgxLCAwLCAwLCAwLCAwLCAwLCAwKSwKICAgICAgICAoMSwgMSwgMCwgMCwgMCwgMCwgMSksCiAgICAgICAgKDEsIDQsIDAsIDAsIDAsIDAsIDEpLAogICAgICAgICgxLCAxMDEsIDAsIDAsIDAsIDAsIDIpLAogICAgICAgICgxLCAxMDcsIDAsIDAsIDAsIDAsIDIpLAogICAgICAgICgxLCAyMDEsIDAsIDAsIDAsIDAsIDIpLAogICAgICAgICgxLCAzMDEsIDAsIDAsIDAsIDAsIDMpLAogICAgICAgICgxLCAzMDgsIDAsIDAsIDAsIDAsIDMpLAogICAgICAgICgxLCAzOTksIDAsIDAsIDAsIDAsIDMpLAogICAgICAgICgxLCA0MDEsIDAsIDAsIDAsIDAsIDQpLAogICAgICAgICgxLCA0MDgsIDAsIDAsIDAsIDAsIDQpLAogICAgICAgICgxLCA0OTksIDAsIDAsIDAsIDAsIDQpLAogICAgICAgICgxLCA1MDEsIDAsIDAsIDAsIDAsIDUpLAogICAgICAgICgxLCA1MDgsIDAsIDAsIDAsIDAsIDUpLAogICAgICAgICgxLCA1OTksIDAsIDAsIDAsIDAsIDUpLAogICAgICAgICgxLCA2MDEsIDAsIDAsIDAsIDAsIDYpLAogICAgICAgICgxLCA2MDgsIDAsIDAsIDAsIDAsIDYpLAogICAgICAgICgxLCA2OTksIDAsIDAsIDAsIDAsIDYpLAogICAgICAgICgxLCA3NzcsIDAsIDAsIDAsIDAsIDk5KSwKICAgICAgICAoMSwgOTk5OTksIDAsIDAsIDAsIDAsIDk5KSwKICAgICAgICAjIG9wIDI6IHNlcnJfaXNfa25vd24KICAgICAgICAoMiwgMCwgMCwgMCwgMCwgMCwgMSksCiAgICAgICAgKDIsIDMwNiwgMCwgMCwgMCwgMCwgMSksCiAgICAgICAgKDIsIDQwNiwgMCwgMCwgMCwgMCwgMSksCiAgICAgICAgKDIsIDYwOCwgMCwgMCwgMCwgMCwgMSksCiAgICAgICAgKDIsIDk5OSwgMCwgMCwgMCwgMCwgMCksCiAgICAgICAgKDIsIDIwMCwgMCwgMCwgMCwgMCwgMCksCiAgICAgICAgIyBvcCAzOiBzZXJyX3JldHJ5YWJsZQogICAgICAgICgzLCAwLCAwLCAwLCAwLCAwLCAwKSwKICAgICAgICAoMywgMSwgMCwgMCwgMCwgMCwgMSksCiAgICAgICAgKDMsIDMsIDAsIDAsIDAsIDAsIDEpLAogICAgICAgICgzLCAzMDYsIDAsIDAsIDAsIDAsIDEpLAogICAgICAgICgzLCAzMDcsIDAsIDAsIDAsIDAsIDEpLAogICAgICAgICgzLCA2MDYsIDAsIDAsIDAsIDAsIDEpLAogICAgICAgICgzLCA0MDUsIDAsIDAsIDAsIDAsIDApLAogICAgICAgICgzLCA1MDUsIDAsIDAsIDAsIDAsIDApLAogICAgICAgICgzLCA3NzcsIDAsIDAsIDAsIDAsIDApLAogICAgICAgICMgb3AgNDogc2Vycl9zZXZlcml0eQogICAgICAgICg0LCAwLCAwLCAwLCAwLCAwLCAwKSwKICAgICAgICAoNCwgMSwgMCwgMCwgMCwgMCwgMSksCiAgICAgICAgKDQsIDMwNiwgMCwgMCwgMCwgMCwgMSksCiAgICAgICAgKDQsIDQwMSwgMCwgMCwgMCwgMCwgMiksCiAgICAgICAgKDQsIDQwNSwgMCwgMCwgMCwgMCwgMyksCiAgICAgICAgKDQsIDQwNiwgMCwgMCwgMCwgMCwgMyksCiAgICAgICAgKDQsIDUwMSwgMCwgMCwgMCwgMCwgMyksCiAgICAgICAgKDQsIDUwNSwgMCwgMCwgMCwgMCwgMyksCiAgICAgICAgKDQsIDUwOCwgMCwgMCwgMCwgMCwgMyksCiAgICAgICAgKDQsIDYwMSwgMCwgMCwgMCwgMCwgMyksCiAgICAgICAgKDQsIDYwNSwgMCwgMCwgMCwgMCwgMyksCiAgICAgICAgKDQsIDYwOCwgMCwgMCwgMCwgMCwgMyksCiAgICAgICAgKDQsIDQsIDAsIDAsIDAsIDAsIDQpLAogICAgICAgICg0LCAzMDIsIDAsIDAsIDAsIDAsIDQpLAogICAgICAgICg0LCA1MDcsIDAsIDAsIDAsIDAsIDQpLAogICAgICAgICg0LCAzOTksIDAsIDAsIDAsIDAsIDQpLAogICAgICAgICg0LCA3NzcsIDAsIDAsIDAsIDAsIDQpLAogICAgICAgICMgb3AgNTogc2Vycl9mYWlsX2Nsb3NlZAogICAgICAgICg1LCAwLCAwLCAwLCAwLCAwLCAwKSwKICAgICAgICAoNSwgMzA2LCAwLCAwLCAwLCAwLCAxKSwKICAgICAgICAoNSwgNjA2LCAwLCAwLCAwLCAwLCAxKSwKICAgICAgICAoNSwgNDA1LCAwLCAwLCAwLCAwLCAyKSwKICAgICAgICAoNSwgNTA1LCAwLCAwLCAwLCAwLCAyKSwKICAgICAgICAoNSwgNzc3LCAwLCAwLCAwLCAwLCAyKSwKICAgICAgICAjIG9wIDY6IHNlcnJfaHR0cF9zdGF0dXMKICAgICAgICAoNiwgMCwgMCwgMCwgMCwgMCwgMjAwKSwKICAgICAgICAoNiwgMSwgMCwgMCwgMCwgMCwgNTAzKSwKICAgICAgICAoNiwgMywgMCwgMCwgMCwgMCwgNTA0KSwKICAgICAgICAoNiwgMTAyLCAwLCAwLCAwLCAwLCA0MDApLAogICAgICAgICg2LCAzMDYsIDAsIDAsIDAsIDAsIDQyOSksCiAgICAgICAgKDYsIDQwNywgMCwgMCwgMCwgMCwgNDEzKSwKICAgICAgICAoNiwgNTA1LCAwLCAwLCAwLCAwLCA0MDkpLAogICAgICAgICg2LCA1OTksIDAsIDAsIDAsIDAsIDUwMSksCiAgICAgICAgKDYsIDYwNiwgMCwgMCwgMCwgMCwgNDI5KSwKICAgICAgICAoNiwgNjA4LCAwLCAwLCAwLCAwLCA0MDkpLAogICAgICAgICg2LCA3NzcsIDAsIDAsIDAsIDAsIDUwMCksCiAgICAgICAgIyBvcCA3OiBzZXJyX25vcm1hbGl6ZQogICAgICAgICg3LCA0LCA0MDYsIDAsIDAsIDAsIDQwNiksCiAgICAgICAgKDcsIDMsIDQwNiwgMCwgMCwgMCwgOTk5KSwKICAgICAgICAoNywgNSwgMCwgMCwgMCwgMCwgMCksCiAgICAgICAgKDcsIDksIDMwMSwgMCwgMCwgMCwgOTk5KSwKICAgICAgICAjIG9wIDg6IHNlbGZ0ZXN0ICsgdW5rbm93biBvcAogICAgICAgICg4LCA0MiwgMCwgMCwgMCwgMCwgMCksCiAgICAgICAgKDk5LCAwLCAwLCAwLCAwLCAwLCA5OTkpLAogICAgXQogICAgZm9yIG9wLCBhLCBiLCBjLCBkLCBlLCBleHAgaW4gY2FzZXM6CiAgICAgICAgZ290ID0gcnVuX2VsZihlbGYsIG9wLCBhLCBiLCBjLCBkLCBlKQogICAgICAgIGlmIGdvdCAhPSBleHA6CiAgICAgICAgICAgIHJhaXNlIFJ1bnRpbWVFcnJvcihmIlNFUlIgRkFJTCB7KG9wLCBhLCBiLCBjLCBkLCBlKX06IGdvdD17Z290fSBleHA9e2V4cH0iKQogICAgbmVnX3JjID0gcnVuX2VsZl9yYyhlbGYsIDEsIC01LCAwLCAwLCAwLCAwKQogICAgaWYgbmVnX3JjICE9IDM6CiAgICAgICAgcmFpc2UgUnVudGltZUVycm9yKGYiU0VSUiBORUcgRkFJTDogZXhwZWN0ZWQgcmM9MywgZ290PXtuZWdfcmN9IikKICAgIHJldHVybiBsZW4oY2FzZXMpICsgMQoKCmRlZiBydW5fZnJhbWVfdGVzdHMoZWxmOiBQYXRoKSAtPiBpbnQ6CiAgICBNQUdJQyA9IDExOTY2Mzk4MjYgICMgIkdTRlIiIDB4NDc1MzQ2NTIKICAgIGNrMSA9IHJ1bl9lbGYoZWxmLCAzLCAxLCAxLCAxMCwgNjQsIDApCiAgICBjazIgPSBydW5fZWxmKGVsZiwgMywgMSwgMSwgMTEsIDY0LCAwKQogICAgaWYgY2sxIDw9IDAgb3IgY2syIDw9IDAgb3IgY2sxID09IGNrMjoKICAgICAgICByYWlzZSBSdW50aW1lRXJyb3IoZiJTRlJNIGJhZCBjaGVja3N1bSBvdXRwdXRzOiBjazE9e2NrMX0gY2syPXtjazJ9IikKICAgICMgRGV0ZXJtaW5pc20gY2hlY2sgb24gY2hlY2tzdW0KICAgIGNrMV9hZ2FpbiA9IHJ1bl9lbGYoZWxmLCAzLCAxLCAxLCAxMCwgNjQsIDApCiAgICBpZiBjazEgIT0gY2sxX2FnYWluOgogICAgICAgIHJhaXNlIFJ1bnRpbWVFcnJvcihmIlNGUk0gbm9uLWRldCBjaGVja3N1bToge2NrMX0gIT0ge2NrMV9hZ2Fpbn0iKQoKICAgIGNhc2VzID0gWwogICAgICAgICMgb3AgMTogc2ZybV9jaGVja19lbnZlbG9wZQogICAgICAgICgxLCBNQUdJQywgMSwgMSwgMCwgMCwgMCksCiAgICAgICAgKDEsIE1BR0lDLCAxLCAyLCAxLCAwLCAwKSwKICAgICAgICAoMSwgTUFHSUMsIDEsIDMsIDIsIDAsIDApLAogICAgICAgICgxLCBNQUdJQywgMSwgNCwgMTUsIDAsIDApLAogICAgICAgICgxLCAxMjM0NSwgMSwgMSwgMCwgMCwgNjAxKSwKICAgICAgICAoMSwgTUFHSUMsIDIsIDEsIDAsIDAsIDYwMiksCiAgICAgICAgKDEsIE1BR0lDLCAxLCAwLCAwLCAwLCA2MDMpLAogICAgICAgICgxLCBNQUdJQywgMSwgNSwgMCwgMCwgNjAzKSwKICAgICAgICAoMSwgTUFHSUMsIDEsIDEsIDE2LCAwLCA2MDMpLAogICAgICAgICgxLCBNQUdJQywgMSwgMSwgLTEsIDAsIDYwMyksCiAgICAgICAgIyBvcCAyOiBzZnJtX2NoZWNrX2JvdW5kcwogICAgICAgICgyLCAxLCAwLCAzMiwgMCwgMCwgMCksCiAgICAgICAgKDIsIDIsIDY0LCA5NiwgMCwgMCwgMCksCiAgICAgICAgKDIsIDIsIDY0LCA5NSwgMCwgMCwgNjA3KSwKICAgICAgICAoMiwgMiwgLTEsIDk2LCAwLCAwLCA2MDQpLAogICAgICAgICgyLCAyLCAyMDAwMDAwMCwgMzAwMDAwMDAsIDAsIDAsIDYwNCksCiAgICAgICAgKDIsIDksIDY0LCA5NiwgMCwgMCwgNjAzKSwKICAgICAgICAoMiwgMSwgNjQsIDk2LCAzMiwgMCwgNjAzKSwKICAgICAgICAjIG9wIDQ6IHNmcm1fY2hlY2tfaW50ZWdyaXR5CiAgICAgICAgKDQsIGNrMSwgY2sxLCA5LCAxMCwgMCwgMCksCiAgICAgICAgKDQsIGNrMSwgY2sxICsgMSwgOSwgMTAsIDAsIDYwNSksCiAgICAgICAgKDQsIDAsIDAsIDksIDEwLCAwLCA2MDUpLAogICAgICAgICg0LCBjazEsIGNrMSwgMTAsIDEwLCAwLCA2MDgpLAogICAgICAgICg0LCBjazEsIGNrMSwgMTAsIDksIDAsIDYwOCksCiAgICAgICAgKDQsIGNrMSwgY2sxLCAtMSwgNSwgMCwgNjA4KSwKICAgICAgICAjIG9wIDU6IHNmcm1fY2hlY2tfYmFja3ByZXNzdXJlCiAgICAgICAgKDUsIDEwLCAxMDAsIDAsIDAsIDAsIDApLAogICAgICAgICg1LCA3OSwgMTAwLCAwLCAwLCAwLCAwKSwKICAgICAgICAoNSwgODAsIDEwMCwgMCwgMCwgMCwgMSksCiAgICAgICAgKDUsIDk5LCAxMDAsIDAsIDAsIDAsIDEpLAogICAgICAgICg1LCAxMDAsIDEwMCwgMCwgMCwgMCwgNjA2KSwKICAgICAgICAoNSwgMTAsIDEwMCwgMSwgMCwgMCwgNjA2KSwKICAgICAgICAoNSwgMTAsIDEwMCwgMCwgNCwgMCwgNjA2KSwKICAgICAgICAoNSwgMTAsIDAsIDAsIDAsIDAsIDYwNiksCiAgICAgICAgKDUsIDEwLCAxMDAsIDAsIDE2LCAwLCA2MDMpLAogICAgICAgICMgb3AgNjogc2ZybV9jaGVja19mdWxsX2hlYWRlciAobWFnaWMgaW5qZWN0ZWQpCiAgICAgICAgKDYsIDEsIDMsIDE2LCA0OCwgMiwgMCksCiAgICAgICAgKDYsIDEsIDMsIDE2LCA0NywgMiwgNjA3KSwKICAgICAgICAoNiwgMiwgMywgMTYsIDQ4LCAyLCA2MDIpLAogICAgICAgICg2LCAxLCA5LCAxNiwgNDgsIDIsIDYwMyksCiAgICAgICAgIyBvcCA3OiBzZWxmdGVzdCArIHVua25vd24gb3AKICAgICAgICAoNywgNDIsIDAsIDAsIDAsIDAsIDApLAogICAgICAgICg5OSwgMCwgMCwgMCwgMCwgMCwgNjk5KSwKICAgIF0KICAgIGZvciBvcCwgYSwgYiwgYywgZCwgZSwgZXhwIGluIGNhc2VzOgogICAgICAgIGdvdCA9IHJ1bl9lbGYoZWxmLCBvcCwgYSwgYiwgYywgZCwgZSkKICAgICAgICBpZiBnb3QgIT0gZXhwOgogICAgICAgICAgICByYWlzZSBSdW50aW1lRXJyb3IoZiJTRlJNIEZBSUwgeyhvcCwgYSwgYiwgYywgZCwgZSl9OiBnb3Q9e2dvdH0gZXhwPXtleHB9IikKICAgIG5lZ19yYyA9IHJ1bl9lbGZfcmMoZWxmLCA1LCAtMSwgMTAwLCAwLCAwLCAwKQogICAgaWYgbmVnX3JjICE9IDM6CiAgICAgICAgcmFpc2UgUnVudGltZUVycm9yKGYiU0ZSTSBORUcgRkFJTDogZXhwZWN0ZWQgcmM9MywgZ290PXtuZWdfcmN9IikKICAgIHJldHVybiBsZW4oY2FzZXMpICsgMyAgIyArMiBjaGVja3N1bSBzYW5pdHkvZGV0ICsgMSBuZWcgcmM9MyBmYWlsLWNsb3NlZAoKCmRlZiBtYWluKCkgLT4gTm9uZToKICAgIHRtcF9maWxlczogbGlzdFtQYXRoXSA9IFtdCiAgICB0cnk6CiAgICAgICAgc3RhdHMgPSBjaGVja19ub19jb2xsaXNpb25zKCkKICAgICAgICBydW5uZXJzID0gewogICAgICAgICAgICAic2VydmljZV9lcnJvciI6IHJ1bl9lcnJvcl90ZXN0cywKICAgICAgICAgICAgInNlcnZpY2VfZnJhbWUiOiBydW5fZnJhbWVfdGVzdHMsCiAgICAgICAgfQogICAgICAgIHRvdGFsX3Rlc3RzID0gMAogICAgICAgIGZvciBrZXksIHNyY19wYXRoIGluIE1PRFVMRVM6CiAgICAgICAgICAgIGVsZjEgPSBQYXRoKGYiL3RtcC9nc19zdGtfe2tleX0uZWxmIikKICAgICAgICAgICAgZWxmMiA9IFBhdGgoZiIvdG1wL2dzX3N0a197a2V5fV9kZXQuZWxmIikKICAgICAgICAgICAgdG1wX2ZpbGVzLmV4dGVuZChbZWxmMSwgZWxmMl0pCgogICAgICAgICAgICBjb21waWxlX2dzKHNyY19wYXRoLCBlbGYxKQogICAgICAgICAgICBjb21waWxlX2dzKHNyY19wYXRoLCBlbGYyKQogICAgICAgICAgICBoMSwgaDIgPSBzaGEyNTZfZmlsZShlbGYxKSwgc2hhMjU2X2ZpbGUoZWxmMikKICAgICAgICAgICAgaWYgaDEgIT0gaDI6CiAgICAgICAgICAgICAgICByYWlzZSBSdW50aW1lRXJyb3IoZiJOT05fREVUIGZvciB7a2V5fToge2gxfSAhPSB7aDJ9IikKICAgICAgICAgICAgaSwgZCwgbiA9IGNoZWNrX3plcm9fbGliYyhlbGYxKQogICAgICAgICAgICBpZiAoaSwgZCwgbikgIT0gKDAsIDAsIDApOgogICAgICAgICAgICAgICAgcmFpc2UgUnVudGltZUVycm9yKGYiTk9UX1pFUk9fTElCQyBmb3Ige2tleX06IElOVEVSUD17aX0gRFlOPXtkfSBORUVERUQ9e259IikKCiAgICAgICAgICAgIHBhc3NlZCA9IHJ1bm5lcnNba2V5XShlbGYxKQogICAgICAgICAgICB0b3RhbF90ZXN0cyArPSBwYXNzZWQKICAgICAgICAgICAgZm5fY291bnQsIG1heF9hcmdzID0gc3RhdHNba2V5XQogICAgICAgICAgICBwcmludCgKICAgICAgICAgICAgICAgIGYie2tleS51cHBlcigpfTogRk5fQ09VTlQ9e2ZuX2NvdW50fSBNQVhfQVJHUz17bWF4X2FyZ3N9ICIKICAgICAgICAgICAgICAgIGYiRUxGX0JZVEVTPXtlbGYxLnN0YXQoKS5zdF9zaXplfSBTSEEyNTY9e2gxWzoxMl19ICIKICAgICAgICAgICAgICAgIGYiREVUPXRydWUgSU5URVJQPXtpfSBEWU5fU0VDPXtkfSBORUVERUQ9e259IFRFU1RTPXtwYXNzZWR9L3twYXNzZWR9IFBBU1MiCiAgICAgICAgICAgICkKCiAgICAgICAgcHJpbnQoZiJTVU1NQVJZOiBNT0RVTEVTPTIvMiBDT0xMSVNJT05TPTAgVE9UQUxfVEVTVFM9e3RvdGFsX3Rlc3RzfS97dG90YWxfdGVzdHN9IFBBU1MiKQogICAgZmluYWxseToKICAgICAgICBmb3IgcCBpbiB0bXBfZmlsZXM6CiAgICAgICAgICAgIGlmIHAuZXhpc3RzKCk6CiAgICAgICAgICAgICAgICBwLnVubGluaygpCgoKaWYgX19uYW1lX18gPT0gIl9fbWFpbl9fIjoKICAgIG1haW4oKQo=\\\',\\n        \\\'--dispatch-fuzz\\\': \\\'IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwoiIiJEZXRlcm1pbmlzdGljIGVuZC10by1lbmQgKyBmdXp6IHZlcmlmaWVyIGZvciBzdGQvc2VydmljZV9kaXNwYXRjaC5ncyAoUGhhc2UgMCBNb3JhdG9yaXVtIGNvbXBsaWFudCkuIiIiCmltcG9ydCBoYXNobGliCmltcG9ydCBvcwppbXBvcnQgcmFuZG9tCmltcG9ydCByZQppbXBvcnQgc3RydWN0CmltcG9ydCBzdWJwcm9jZXNzCmZyb20gcGF0aGxpYiBpbXBvcnQgUGF0aAoKUk9PVCA9IFBhdGgoX19maWxlX18pLnJlc29sdmUoKS5wYXJlbnQucGFyZW50ClNURF9ESVIgPSBST09UIC8gInN0ZCIKU1JDID0gU1REX0RJUiAvICJzZXJ2aWNlX2Rpc3BhdGNoLmdzIgpDT01QSUxFUiA9IFJPT1QgLyAic2NyaXB0cyIgLyAiZ3Mtc2VsZmhvc3QtY29tcGlsZS5zaCIKCkZOX1JFID0gcmUuY29tcGlsZShyIl5ccypmblxzKyhbQS1aYS16X11bQS1aYS16MC05X10qKVxzKlwoKFteKV0qKVwpIiwgcmUuTSkKTUFHSUMgPSAxMTk2NjM5ODI2ICAjICJHU0ZSIgoKCmRlZiBzaGEyNTZfZmlsZShwOiBQYXRoKSAtPiBzdHI6CiAgICByZXR1cm4gaGFzaGxpYi5zaGEyNTYocC5yZWFkX2J5dGVzKCkpLmhleGRpZ2VzdCgpCgoKZGVmIGV4dHJhY3RfZm5zKHNyYzogc3RyKSAtPiBsaXN0W3R1cGxlW3N0ciwgaW50XV06CiAgICBvdXQ6IGxpc3RbdHVwbGVbc3RyLCBpbnRdXSA9IFtdCiAgICBmb3IgbmFtZSwgcGFyYW1zIGluIEZOX1JFLmZpbmRhbGwoc3JjKToKICAgICAgICBhcmdjID0gMCBpZiBub3QgcGFyYW1zLnN0cmlwKCkgZWxzZSBsZW4oW3AgZm9yIHAgaW4gcGFyYW1zLnNwbGl0KCIsIikgaWYgcC5zdHJpcCgpXSkKICAgICAgICBvdXQuYXBwZW5kKChuYW1lLCBhcmdjKSkKICAgIHJldHVybiBvdXQKCgpkZWYgY2hlY2tfbm9fY29sbGlzaW9ucygpIC0+IHR1cGxlW2ludCwgaW50XToKICAgIGV4aXN0aW5nOiBkaWN0W3N0ciwgc3RyXSA9IHt9CiAgICBmb3IgcCBpbiBzb3J0ZWQoU1REX0RJUi5nbG9iKCIqLmdzIikpOgogICAgICAgIGlmIHAucmVzb2x2ZSgpID09IFNSQy5yZXNvbHZlKCk6CiAgICAgICAgICAgIGNvbnRpbnVlCiAgICAgICAgZm9yIG5hbWUsIF8gaW4gZXh0cmFjdF9mbnMocC5yZWFkX3RleHQoKSk6CiAgICAgICAgICAgIGlmIG5hbWUgIT0gIm1haW4iOgogICAgICAgICAgICAgICAgZXhpc3RpbmdbbmFtZV0gPSBwLm5hbWUKCiAgICBmbnMgPSBleHRyYWN0X2ZucyhTUkMucmVhZF90ZXh0KCkpCiAgICBsb2NhbF9zZWVuOiBzZXRbc3RyXSA9IHNldCgpCiAgICBtYXhfYXJncyA9IDAKICAgIGZvciBuYW1lLCBhcmdjIGluIGZuczoKICAgICAgICBpZiBhcmdjID4gNjoKICAgICAgICAgICAgcmFpc2UgUnVudGltZUVycm9yKGYiVE9PX01BTllfQVJHUzoge25hbWV9IGhhcyB7YXJnY30gPiA2IGFyZ3MiKQogICAgICAgIG1heF9hcmdzID0gbWF4KG1heF9hcmdzLCBhcmdjKQogICAgICAgIGlmIG5hbWUgaW4gbG9jYWxfc2VlbjoKICAgICAgICAgICAgcmFpc2UgUnVudGltZUVycm9yKGYiTE9DQUxfRFVQX0ZOOiB7bmFtZX0iKQogICAgICAgIGxvY2FsX3NlZW4uYWRkKG5hbWUpCiAgICAgICAgaWYgbmFtZSAhPSAibWFpbiIgYW5kIG5hbWUgaW4gZXhpc3Rpbmc6CiAgICAgICAgICAgIHJhaXNlIFJ1bnRpbWVFcnJvcihmIlNURF9DT0xMSVNJT046IHtuYW1lfSBjb2xsaWRlcyB3aXRoIHtleGlzdGluZ1tuYW1lXX0iKQogICAgcmV0dXJuIGxlbihmbnMpLCBtYXhfYXJncwoKCmRlZiBjb21waWxlX2dzKHNyY19wYXRoOiBQYXRoLCBvdXRfcGF0aDogUGF0aCkgLT4gTm9uZToKICAgIHJlcyA9IHN1YnByb2Nlc3MucnVuKAogICAgICAgIFsiYmFzaCIsIHN0cihDT01QSUxFUiksIHN0cihzcmNfcGF0aCksIHN0cihvdXRfcGF0aCksICItLXJlZ2lvbnMiLCAiMCIsICItLXNjYWxhcnMiLCAiNiJdLAogICAgICAgIGNhcHR1cmVfb3V0cHV0PVRydWUsCiAgICAgICAgdGV4dD1UcnVlLAogICAgICAgIHRpbWVvdXQ9NjAsCiAgICApCiAgICBpZiByZXMucmV0dXJuY29kZSAhPSAwOgogICAgICAgIHJhaXNlIFJ1bnRpbWVFcnJvcihmImNvbXBpbGUgZmFpbGVkIGZvciB7c3JjX3BhdGgubmFtZX06IHtyZXMuc3Rkb3V0fVxue3Jlcy5zdGRlcnJ9IikKICAgIG9zLmNobW9kKG91dF9wYXRoLCAwbzc1NSkKCgpkZWYgY2hlY2tfemVyb19saWJjKGVsZjogUGF0aCkgLT4gdHVwbGVbaW50LCBpbnQsIGludF06CiAgICBsX291dCA9IHN1YnByb2Nlc3MucnVuKFsicmVhZGVsZiIsICItbCIsIHN0cihlbGYpXSwgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwgdGV4dD1UcnVlKS5zdGRvdXQKICAgIGRfb3V0ID0gc3VicHJvY2Vzcy5ydW4oWyJyZWFkZWxmIiwgIi1kIiwgc3RyKGVsZildLCBjYXB0dXJlX291dHB1dD1UcnVlLCB0ZXh0PVRydWUpLnN0ZG91dAogICAgcmV0dXJuIGxfb3V0LmNvdW50KCJJTlRFUlAiKSwgbF9vdXQuY291bnQoIkRZTkFNSUMiKSwgZF9vdXQuY291bnQoIk5FRURFRCIpCgoKZGVmIHJ1bl9lbGYoZWxmOiBQYXRoLCBvcDogaW50LCBhOiBpbnQgPSAwLCBiOiBpbnQgPSAwLCBjOiBpbnQgPSAwLCBkOiBpbnQgPSAwLCBlOiBpbnQgPSAwKSAtPiBpbnQ6CiAgICByZXMgPSBzdWJwcm9jZXNzLnJ1bigKICAgICAgICBbc3RyKGVsZildLAogICAgICAgIGlucHV0PXN0cnVjdC5wYWNrKCI8NnEiLCBvcCwgYSwgYiwgYywgZCwgZSksCiAgICAgICAgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwKICAgICAgICBlbnY9eyJQQVRIIjogIiJ9LAogICAgICAgIHRpbWVvdXQ9MTAsCiAgICApCiAgICBpZiByZXMucmV0dXJuY29kZSAhPSAwOgogICAgICAgIHJhaXNlIFJ1bnRpbWVFcnJvcihmInVuZXhwZWN0ZWQgcmM9e3Jlcy5yZXR1cm5jb2RlfSBmb3IgeyhvcCwgYSwgYiwgYywgZCwgZSl9IikKICAgIHJldHVybiBzdHJ1Y3QudW5wYWNrKCI8cSIsIHJlcy5zdGRvdXRbOjhdKVswXQoKCmRlZiBydW5fZWxmX3JjKGVsZjogUGF0aCwgb3A6IGludCwgYTogaW50ID0gMCwgYjogaW50ID0gMCwgYzogaW50ID0gMCwgZDogaW50ID0gMCwgZTogaW50ID0gMCkgLT4gaW50OgogICAgcmVzID0gc3VicHJvY2Vzcy5ydW4oCiAgICAgICAgW3N0cihlbGYpXSwKICAgICAgICBpbnB1dD1zdHJ1Y3QucGFjaygiPDZxIiwgb3AsIGEsIGIsIGMsIGQsIGUpLAogICAgICAgIGNhcHR1cmVfb3V0cHV0PVRydWUsCiAgICAgICAgZW52PXsiUEFUSCI6ICIifSwKICAgICAgICB0aW1lb3V0PTEwLAogICAgKQogICAgcmV0dXJuIHJlcy5yZXR1cm5jb2RlCgoKZGVmIHVucGFja19yZXNwb25zZSh3OiBpbnQpIC0+IHR1cGxlW2ludCwgaW50LCBpbnQsIGludCwgaW50XToKICAgIGNvZGUgPSB3ICYgMHhGRkZGCiAgICBkaXNwID0gKHcgPj4gMTYpICYgMHhGCiAgICBodHRwX3N0ID0gKHcgPj4gMjApICYgMHgzRkYKICAgIG5leHRfc3QgPSAodyA+PiAzMCkgJiAweEYKICAgIGRvbSA9ICh3ID4+IDM0KSAmIDB4RgogICAgcmV0dXJuIGNvZGUsIGRpc3AsIGh0dHBfc3QsIG5leHRfc3QsIGRvbQoKCmRlZiBweV9kb21haW4oY29kZTogaW50KSAtPiBpbnQ6CiAgICBpZiBjb2RlID09IDA6CiAgICAgICAgcmV0dXJuIDAKICAgIGlmIDEgPD0gY29kZSA8PSA0OgogICAgICAgIHJldHVybiAxCiAgICBpZiAoMTAxIDw9IGNvZGUgPD0gMTA3KSBvciBjb2RlID09IDIwMToKICAgICAgICByZXR1cm4gMgogICAgaWYgKDMwMSA8PSBjb2RlIDw9IDMwOCkgb3IgY29kZSA9PSAzOTk6CiAgICAgICAgcmV0dXJuIDMKICAgIGlmICg0MDEgPD0gY29kZSA8PSA0MDgpIG9yIGNvZGUgPT0gNDk5OgogICAgICAgIHJldHVybiA0CiAgICBpZiAoNTAxIDw9IGNvZGUgPD0gNTA4KSBvciBjb2RlID09IDU5OToKICAgICAgICByZXR1cm4gNQogICAgaWYgKDYwMSA8PSBjb2RlIDw9IDYwOCkgb3IgY29kZSA9PSA2OTk6CiAgICAgICAgcmV0dXJuIDYKICAgIHJldHVybiA5OQoKCmRlZiBweV9yZXRyeWFibGUoY29kZTogaW50KSAtPiBpbnQ6CiAgICByZXR1cm4gMSBpZiBjb2RlIGluICgxLCAzLCAzMDYsIDMwNywgNjA2KSBlbHNlIDAKCgpkZWYgcHlfaHR0cF9zdGF0dXMoY29kZTogaW50KSAtPiBpbnQ6CiAgICBpZiBjb2RlID09IDA6CiAgICAgICAgcmV0dXJuIDIwMAogICAgaWYgY29kZSA9PSAxOgogICAgICAgIHJldHVybiA1MDMKICAgIGlmIGNvZGUgPT0gMjoKICAgICAgICByZXR1cm4gNTAyCiAgICBpZiBjb2RlID09IDM6CiAgICAgICAgcmV0dXJuIDUwNAogICAgaWYgY29kZSA9PSA0OgogICAgICAgIHJldHVybiA1MDAKICAgIGlmIDEwMSA8PSBjb2RlIDw9IDEwNzoKICAgICAgICByZXR1cm4gNDAwCiAgICBpZiBjb2RlID09IDIwMToKICAgICAgICByZXR1cm4gNTAxCiAgICBpZiBjb2RlID09IDMwNjoKICAgICAgICByZXR1cm4gNDI5CiAgICBpZiBjb2RlID09IDMwNzoKICAgICAgICByZXR1cm4gNTA0CiAgICBpZiAzMDEgPD0gY29kZSA8PSAzMDg6CiAgICAgICAgcmV0dXJuIDQwMAogICAgaWYgY29kZSA9PSAzOTk6CiAgICAgICAgcmV0dXJuIDUwMQogICAgaWYgY29kZSA9PSA0MDc6CiAgICAgICAgcmV0dXJuIDQxMwogICAgaWYgNDAxIDw9IGNvZGUgPD0gNDA4OgogICAgICAgIHJldHVybiA0MDAKICAgIGlmIGNvZGUgPT0gNDk5OgogICAgICAgIHJldHVybiA1MDEKICAgIGlmIGNvZGUgaW4gKDUwNSwgNTA4KToKICAgICAgICByZXR1cm4gNDA5CiAgICBpZiBjb2RlID09IDUwNzoKICAgICAgICByZXR1cm4gNTAwCiAgICBpZiA1MDEgPD0gY29kZSA8PSA1MDY6CiAgICAgICAgcmV0dXJuIDQwMAogICAgaWYgY29kZSA9PSA1OTk6CiAgICAgICAgcmV0dXJuIDUwMQogICAgaWYgY29kZSA9PSA2MDY6CiAgICAgICAgcmV0dXJuIDQyOQogICAgaWYgY29kZSA9PSA2MDg6CiAgICAgICAgcmV0dXJuIDQwOQogICAgaWYgNjAxIDw9IGNvZGUgPD0gNjA3OgogICAgICAgIHJldHVybiA0MDAKICAgIGlmIGNvZGUgPT0gNjk5OgogICAgICAgIHJldHVybiA1MDEKICAgIHJldHVybiA1MDAKCgpkZWYgcHlfbm9ybWFsaXplX2V4cGVjdGVkKHN2Y19pZDogaW50LCByYXdfY29kZTogaW50LCBjdXJfc3Q6IGludCwgcGVlcl9icDogaW50LCByZXRyeV9jbnQ6IGludCwgbWF4X3JldHJpZXM6IGludCA9IDMpOgogICAgaWYgbm90ICgxIDw9IHN2Y19pZCA8PSA0KToKICAgICAgICBlZmYgPSA2MDMKICAgIGVsaWYgbm90ICgwIDw9IGN1cl9zdCA8PSA4KToKICAgICAgICBlZmYgPSA2OTkKICAgIGVsaWYgcGVlcl9icCAhPSAwOgogICAgICAgIGVmZiA9IDYwNgogICAgZWxzZToKICAgICAgICBlZmYgPSAwIGlmIHJhd19jb2RlID09IDAgZWxzZSAocmF3X2NvZGUgaWYgcHlfZG9tYWluKHJhd19jb2RlKSAhPSA5OSBlbHNlIDk5OSkKICAgIGRvbSA9IHB5X2RvbWFpbihlZmYpCiAgICBkb21fbiA9IDE1IGlmIGRvbSA9PSA5OSBlbHNlIChkb20gJiAxNSkKICAgIGh0dHBfc3QgPSBweV9odHRwX3N0YXR1cyhlZmYpCiAgICBjYW5fcmV0cnkgPSAxIGlmIChweV9yZXRyeWFibGUoZWZmKSA9PSAxIGFuZCAwIDw9IHJldHJ5X2NudCA8IG1heF9yZXRyaWVzKSBlbHNlIDAKICAgIGRpc3AgPSAwIGlmIGVmZiA9PSAwIGVsc2UgKDEgaWYgY2FuX3JldHJ5ID09IDEgZWxzZSAyKQogICAgbmV4dF9zdCA9IDYgaWYgZWZmID09IDAgZWxzZSAoOCBpZiBjYW5fcmV0cnkgPT0gMSBlbHNlIDcpCiAgICByZXR1cm4gZWZmLCBkaXNwLCBodHRwX3N0LCBuZXh0X3N0LCBkb21fbgoKCmRlZiBydW5fdW5pdF90ZXN0cyhlbGY6IFBhdGgpIC0+IGludDoKICAgIHBhc3NlZCA9IDAKICAgICMgMS4gU2VsZi10ZXN0ICYgdW5rbm93biBvcAogICAgYXNzZXJ0IHJ1bl9lbGYoZWxmLCAxMCwgNDIpID09IDAsICJzZWxmdGVzdCBmYWlsZWQiCiAgICBwYXNzZWQgKz0gMQogICAgYXNzZXJ0IHJ1bl9lbGYoZWxmLCA5OSwgMCkgPT0gNjk5LCAidW5rbm93biBvcCBtdXN0IGZhaWwtY2xvc2VkIHdpdGggNjk5IgogICAgcGFzc2VkICs9IDEKICAgICMgMi4gTmVnYXRpdmUgYXJnIGZhaWwtY2xvc2VkIHJjPTMKICAgIGFzc2VydCBydW5fZWxmX3JjKGVsZiwgMSwgLTEsIDEsIDY0LCA5NiwgMCkgPT0gMywgIm5lZ2F0aXZlIHNlbnRpbmVsIG11c3QgcmV0dXJuIHJjPTMiCiAgICBwYXNzZWQgKz0gMQoKICAgICMgMy4gRnJhbWUgaW5nZXN0IChvcD0xIHdpdGggaW5qZWN0ZWQgbWFnaWMsIG9wPTExIHdpdGggZXhwbGljaXQgbWFnaWMpCiAgICBmcmFtZV9jYXNlcyA9IFsKICAgICAgICAoMSwgMSwgMSwgNjQsIDk2LCAwLCAwKSwKICAgICAgICAoMSwgMSwgNCwgMCwgMzIsIDE1LCAwKSwKICAgICAgICAoMSwgMiwgMSwgNjQsIDk2LCAwLCA2MDIpLAogICAgICAgICgxLCAxLCAwLCA2NCwgOTYsIDAsIDYwMyksCiAgICAgICAgKDEsIDEsIDUsIDY0LCA5NiwgMCwgNjAzKSwKICAgICAgICAoMSwgMSwgMiwgNjQsIDk2LCAxNiwgNjAzKSwKICAgICAgICAoMSwgMSwgMiwgNjQsIDk1LCAwLCA2MDcpLAogICAgICAgICgxLCAxLCAyLCAyMDAwMDAwMCwgMzAwMDAwMDAsIDAsIDYwNCksCiAgICAgICAgKDExLCAxMjM0NSwgMSwgMSwgNjQsIDk2LCA2MDEpLAogICAgICAgICgxMSwgTUFHSUMsIDEsIDEsIDY0LCA5NiwgMCksCiAgICBdCiAgICBmb3Igb3AsIGEsIGIsIGMsIGQsIGUsIGV4cCBpbiBmcmFtZV9jYXNlczoKICAgICAgICBnb3QgPSBydW5fZWxmKGVsZiwgb3AsIGEsIGIsIGMsIGQsIGUpCiAgICAgICAgaWYgZ290ICE9IGV4cDoKICAgICAgICAgICAgcmFpc2UgUnVudGltZUVycm9yKGYiRlJBTUUgeyhvcCwgYSwgYiwgYywgZCwgZSl9OiBnb3Q9e2dvdH0gZXhwPXtleHB9IikKICAgICAgICBwYXNzZWQgKz0gMQoKICAgICMgNC4gQmFja3ByZXNzdXJlICsgc2VxIG1vbm90b25pY2l0eSAob3A9Miwgb3A9MTIpCiAgICBicF9jYXNlcyA9IFsKICAgICAgICAoMiwgMTAsIDEwMCwgMCwgMCwgMSwgMCksCiAgICAgICAgKDIsIDgwLCAxMDAsIDAsIDAsIDEsIDEpLAogICAgICAgICgyLCAxMDAsIDEwMCwgMCwgMCwgMSwgNjA2KSwKICAgICAgICAoMiwgMTAsIDEwMCwgMSwgMCwgMSwgNjA2KSwKICAgICAgICAoMiwgMTAsIDEwMCwgMCwgNCwgMSwgNjA2KSwKICAgICAgICAoMiwgMTAsIDEwMCwgMCwgMTYsIDEsIDYwMyksCiAgICAgICAgKDEyLCAxMCwgMTAwLCA1LCA1LCAwLCA2MDgpLAogICAgICAgICgxMiwgMTAsIDEwMCwgMTAsIDksIDAsIDYwOCksCiAgICAgICAgKDEyLCAxMCwgMTAwLCAxMCwgMTEsIDAsIDApLAogICAgXQogICAgZm9yIG9wLCBhLCBiLCBjLCBkLCBlLCBleHAgaW4gYnBfY2FzZXM6CiAgICAgICAgZ290ID0gcnVuX2VsZihlbGYsIG9wLCBhLCBiLCBjLCBkLCBlKQogICAgICAgIGlmIGdvdCAhPSBleHA6CiAgICAgICAgICAgIHJhaXNlIFJ1bnRpbWVFcnJvcihmIkJQIHsob3AsIGEsIGIsIGMsIGQsIGUpfTogZ290PXtnb3R9IGV4cD17ZXhwfSIpCiAgICAgICAgcGFzc2VkICs9IDEKCiAgICAjIDUuIFJvdXRpbmc6IFJQQy9uZXQgKG9wPTMpLCBIVFRQIChvcD00LDEzKSwgS1YgKG9wPTUpLCBJT19DVFJMIChvcD02LDE0KQogICAgcm91dGVfY2FzZXMgPSBbCiAgICAgICAgIyBSUEMvbmV0CiAgICAgICAgKDMsIDIsIDgwODAsIDQsIDQsIDUsIDApLAogICAgICAgICgzLCAzLCA0NDMsIDE2LCAxLCAyLCAwKSwKICAgICAgICAoMywgMSwgMCwgMzIsIDAsIDEsIDApLAogICAgICAgICgzLCA0LCA4MCwgNCwgNCwgNSwgMzAxKSwKICAgICAgICAoMywgMiwgODA4MCwgNCwgMCwgNSwgMzAyKSwKICAgICAgICAoMywgMiwgMCwgNCwgNCwgNSwgMzAzKSwKICAgICAgICAoMywgMiwgODA4MCwgMTYsIDQsIDUsIDMwNSksCiAgICAgICAgIyBIVFRQCiAgICAgICAgKDQsIDEsIDExLCAxNiwgMjU2LCAwLCAwKSwKICAgICAgICAoNCwgMywgMTEsIDE2LCAyNTYsIDEwMjQsIDApLAogICAgICAgICg0LCA5LCAxMSwgMTYsIDI1NiwgMCwgNDAxKSwKICAgICAgICAoNCwgMSwgMjAsIDE2LCAyNTYsIDAsIDQwMiksCiAgICAgICAgKDQsIDEsIDExLCAwLCAyNTYsIDAsIDQwMyksCiAgICAgICAgKDQsIDEsIDExLCAxNiwgNDAwMDAsIDAsIDQwNCksCiAgICAgICAgKDQsIDEsIDExLCAxNiwgMjU2LCAxMCwgNDA3KSwKICAgICAgICAoMTMsIDEsIDExLCAxNiwgMjU2LCAxLCA0MDUpLAogICAgICAgICMgS1YgKGZyb21fc3QgZml4ZWQgdG8gMz1BQ1RJVkUpCiAgICAgICAgKDUsIDIsIDE2LCA2NCwgMTA0LCA0LCAwKSwKICAgICAgICAoNSwgMSwgMTYsIDAsIDQwLCA1LCAwKSwKICAgICAgICAoNSwgOSwgMTYsIDAsIDQwLCA1LCA1MDMpLAogICAgICAgICg1LCAxLCAxNiwgMSwgNTAsIDUsIDUwNCksCiAgICAgICAgKDUsIDIsIDE2LCA2NCwgMTAzLCA0LCA1MDYpLAogICAgICAgICg1LCAyLCAxNiwgNjQsIDEwNCwgMiwgNTA3KSwKICAgICAgICAjIElPX0NUUkwKICAgICAgICAoNiwgNCwgNjQsIDEyOCwgNTAwLCAxLCAwKSwKICAgICAgICAoNiwgNCwgNjQsIDEyOCwgOTk5OTk5OTksIDEsIDMpLAogICAgICAgICg2LCA0LCAxMjgsIDY0LCA1MDAsIDEsIDQpLAogICAgICAgICgxNCwgNCwgNjQsIDEyOCwgMSwgMCwgMiksCiAgICAgICAgKDE0LCA0LCA2NCwgMTI4LCAxLCAtMTEsIDEpLAogICAgICAgICgxNCwgNCwgNjQsIDEyOCwgMSwgLTExMCwgMyksCiAgICAgICAgKDE0LCA0LCA2NCwgMTI4LCAxLCAtOSwgNCksCiAgICBdCiAgICBmb3Igb3AsIGEsIGIsIGMsIGQsIGUsIGV4cCBpbiByb3V0ZV9jYXNlczoKICAgICAgICBnb3QgPSBydW5fZWxmKGVsZiwgb3AsIGEsIGIsIGMsIGQsIGUpCiAgICAgICAgaWYgZ290ICE9IGV4cDoKICAgICAgICAgICAgcmFpc2UgUnVudGltZUVycm9yKGYiUk9VVEUgeyhvcCwgYSwgYiwgYywgZCwgZSl9OiBnb3Q9e2dvdH0gZXhwPXtleHB9IikKICAgICAgICBwYXNzZWQgKz0gMQoKICAgICMgNi4gRlNNIHRyYW5zaXRpb25zIChvcD05KQogICAgZnNtX2Nhc2VzID0gWwogICAgICAgICgwLCAxLCAwKSwgKDEsIDIsIDApLCAoMiwgMywgMCksICgzLCA0LCAwKSwgKDQsIDUsIDApLCAoNSwgNiwgMCksCiAgICAgICAgKDYsIDAsIDApLCAoNywgMCwgMCksICg4LCAxLCAwKSwgKDgsIDcsIDApLCAoMiwgOCwgMCksICg1LCA3LCAwKSwKICAgICAgICAoMCwgNiwgNzAyKSwgKDEsIDUsIDcwMiksICg2LCA1LCA3MDIpLCAoOSwgMCwgNzAyKSwKICAgIF0KICAgIGZvciBhLCBiLCBleHAgaW4gZnNtX2Nhc2VzOgogICAgICAgIGdvdCA9IHJ1bl9lbGYoZWxmLCA5LCBhLCBiKQogICAgICAgIGlmIGdvdCAhPSBleHA6CiAgICAgICAgICAgIHJhaXNlIFJ1bnRpbWVFcnJvcihmIkZTTSB7KGEsIGIpfTogZ290PXtnb3R9IGV4cD17ZXhwfSIpCiAgICAgICAgcGFzc2VkICs9IDEKCiAgICByZXR1cm4gcGFzc2VkCgoKZGVmIHJ1bl9mdXp6X3Rlc3RzKGVsZjogUGF0aCwgbl92ZWN0b3JzOiBpbnQgPSAyMjApIC0+IGludDoKICAgIHJuZyA9IHJhbmRvbS5SYW5kb20oMjAyNjEyMjYpCiAgICBrbm93bl9jb2RlcyA9IFsKICAgICAgICAwLCAxLCAyLCAzLCA0LAogICAgICAgIDEwMSwgMTAyLCAxMDcsIDIwMSwKICAgICAgICAzMDEsIDMwMiwgMzAzLCAzMDQsIDMwNSwgMzA2LCAzMDcsIDMwOCwgMzk5LAogICAgICAgIDQwMSwgNDAyLCA0MDMsIDQwNCwgNDA1LCA0MDYsIDQwNywgNDA4LCA0OTksCiAgICAgICAgNTAxLCA1MDIsIDUwMywgNTA0LCA1MDUsIDUwNiwgNTA3LCA1MDgsIDU5OSwKICAgICAgICA2MDEsIDYwMiwgNjAzLCA2MDQsIDYwNSwgNjA2LCA2MDcsIDYwOCwgNjk5LAogICAgICAgIDc3NywgODg4LCA5OTksCiAgICBdCiAgICBwYXNzZWQgPSAwCiAgICBmb3IgaSBpbiByYW5nZShuX3ZlY3RvcnMpOgogICAgICAgIG1vZGUgPSBpICUgMwogICAgICAgIGlmIG1vZGUgPT0gMDoKICAgICAgICAgICAgIyBvcD03OiBzZHNwX25vcm1hbGl6ZV9yZXNwb25zZSBhZ2FpbnN0IHJlZmVyZW5jZSBQeXRob24gb3JhY2xlCiAgICAgICAgICAgIHN2Y19pZCA9IHJuZy5jaG9pY2UoWzAsIDEsIDIsIDMsIDQsIDVdKQogICAgICAgICAgICByYXdfY29kZSA9IHJuZy5jaG9pY2Uoa25vd25fY29kZXMpCiAgICAgICAgICAgIGN1cl9zdCA9IHJuZy5jaG9pY2UoWzAsIDEsIDIsIDMsIDQsIDUsIDYsIDcsIDgsIDldKQogICAgICAgICAgICBwZWVyX2JwID0gcm5nLmNob2ljZShbMCwgMCwgMCwgMV0pCiAgICAgICAgICAgIHJldHJ5X2NudCA9IHJuZy5jaG9pY2UoWzAsIDEsIDIsIDMsIDRdKQogICAgICAgICAgICBnb3RfdyA9IHJ1bl9lbGYoZWxmLCA3LCBzdmNfaWQsIHJhd19jb2RlLCBjdXJfc3QsIHBlZXJfYnAsIHJldHJ5X2NudCkKICAgICAgICAgICAgZ290ID0gdW5wYWNrX3Jlc3BvbnNlKGdvdF93KQogICAgICAgICAgICBleHAgPSBweV9ub3JtYWxpemVfZXhwZWN0ZWQoc3ZjX2lkLCByYXdfY29kZSwgY3VyX3N0LCBwZWVyX2JwLCByZXRyeV9jbnQsIDMpCiAgICAgICAgICAgIGlmIGdvdCAhPSBleHA6CiAgICAgICAgICAgICAgICByYWlzZSBSdW50aW1lRXJyb3IoZiJGVVpaX05PUk1be2l9XSB7KHN2Y19pZCwgcmF3X2NvZGUsIGN1cl9zdCwgcGVlcl9icCwgcmV0cnlfY250KX06IGdvdD17Z290fSBleHA9e2V4cH0iKQogICAgICAgIGVsaWYgbW9kZSA9PSAxOgogICAgICAgICAgICAjIG9wPTE1OiBlbmQtdG8tZW5kIGRpc3BhdGNoIHBpcGVsaW5lIChtYXhfZGVwdGg9MTAwKQogICAgICAgICAgICBzdmNfaWQgPSBybmcuY2hvaWNlKFswLCAxLCAyLCAzLCA0LCA1XSkKICAgICAgICAgICAgcGxlbiA9IHJuZy5jaG9pY2UoWzAsIDE2LCA2NCwgNTEyLCAyMDAwMDAwMF0pCiAgICAgICAgICAgIGF2YWlsID0gcGxlbiArIHJuZy5jaG9pY2UoWzAsIDE2LCAzMSwgMzIsIDY0XSkKICAgICAgICAgICAgZGVwdGggPSBybmcuY2hvaWNlKFswLCAxMCwgNzksIDgwLCA5OSwgMTAwLCAxMjBdKQogICAgICAgICAgICBzdWJfY29kZSA9IHJuZy5jaG9pY2Uoa25vd25fY29kZXMpCiAgICAgICAgICAgIGdvdF93ID0gcnVuX2VsZihlbGYsIDE1LCBzdmNfaWQsIHBsZW4sIGF2YWlsLCBkZXB0aCwgc3ViX2NvZGUpCiAgICAgICAgICAgIGdvdCA9IHVucGFja19yZXNwb25zZShnb3RfdykKICAgICAgICAgICAgaWYgbm90ICgxIDw9IHN2Y19pZCA8PSA0KToKICAgICAgICAgICAgICAgIGZlID0gNjAzCiAgICAgICAgICAgIGVsaWYgcGxlbiA8IDAgb3IgcGxlbiA+IDE2Nzc3MjE2OgogICAgICAgICAgICAgICAgZmUgPSA2MDQKICAgICAgICAgICAgZWxpZiBhdmFpbCA8IDMyICsgcGxlbjoKICAgICAgICAgICAgICAgIGZlID0gNjA3CiAgICAgICAgICAgIGVsc2U6CiAgICAgICAgICAgICAgICBmZSA9IDAKICAgICAgICAgICAgaWYgZmUgIT0gMDoKICAgICAgICAgICAgICAgIGVmZiA9IGZlCiAgICAgICAgICAgIGVsaWYgZGVwdGggPj0gMTAwOgogICAgICAgICAgICAgICAgZWZmID0gNjA2CiAgICAgICAgICAgIGVsc2U6CiAgICAgICAgICAgICAgICBlZmYgPSBzdWJfY29kZQogICAgICAgICAgICBleHAgPSBweV9ub3JtYWxpemVfZXhwZWN0ZWQoc3ZjX2lkLCBlZmYsIDUsIDAsIDAsIDMpCiAgICAgICAgICAgIGlmIGdvdCAhPSBleHA6CiAgICAgICAgICAgICAgICByYWlzZSBSdW50aW1lRXJyb3IoZiJGVVpaX1BJUEVbe2l9XSB7KHN2Y19pZCwgcGxlbiwgYXZhaWwsIGRlcHRoLCBzdWJfY29kZSl9OiBnb3Q9e2dvdH0gZXhwPXtleHB9IikKICAgICAgICBlbHNlOgogICAgICAgICAgICAjIG9wPTg6IGZ1bGwgdmFsaWQvYnAgZGlzcGF0Y2ggcGlwZWxpbmUgKyBkZXRlcm1pbmlzbSByZXBlYXQgY2hlY2sKICAgICAgICAgICAgc3ZjX2lkID0gcm5nLmNob2ljZShbMSwgMiwgMywgNF0pCiAgICAgICAgICAgIHBsZW4gPSBybmcucmFuZGludCgwLCAxMDI0KQogICAgICAgICAgICBhdmFpbCA9IHBsZW4gKyBybmcuY2hvaWNlKFsyMCwgMzIsIDY0XSkKICAgICAgICAgICAgbWF4X2RlcHRoID0gcm5nLmNob2ljZShbMTAsIDUwLCAxMDBdKQogICAgICAgICAgICBkZXB0aCA9IHJuZy5yYW5kaW50KDAsIG1heF9kZXB0aCArIDEwKQogICAgICAgICAgICB3MSA9IHJ1bl9lbGYoZWxmLCA4LCBzdmNfaWQsIHBsZW4sIGF2YWlsLCBkZXB0aCwgbWF4X2RlcHRoKQogICAgICAgICAgICB3MiA9IHJ1bl9lbGYoZWxmLCA4LCBzdmNfaWQsIHBsZW4sIGF2YWlsLCBkZXB0aCwgbWF4X2RlcHRoKQogICAgICAgICAgICBpZiB3MSAhPSB3MjoKICAgICAgICAgICAgICAgIHJhaXNlIFJ1bnRpbWVFcnJvcihmIkZVWlpfTk9OREVUW3tpfV06IHt3MX0gIT0ge3cyfSIpCiAgICAgICAgICAgIGNvZGUsIGRpc3AsIGh0dHBfc3QsIG5leHRfc3QsIF8gPSB1bnBhY2tfcmVzcG9uc2UodzEpCiAgICAgICAgICAgIGlmIGF2YWlsIDwgMzIgKyBwbGVuOgogICAgICAgICAgICAgICAgYXNzZXJ0IChjb2RlLCBkaXNwLCBodHRwX3N0LCBuZXh0X3N0KSA9PSAoNjA3LCAyLCA0MDAsIDcpCiAgICAgICAgICAgIGVsaWYgZGVwdGggPj0gbWF4X2RlcHRoOgogICAgICAgICAgICAgICAgYXNzZXJ0IChjb2RlLCBkaXNwLCBodHRwX3N0LCBuZXh0X3N0KSA9PSAoNjA2LCAxLCA0MjksIDgpCiAgICAgICAgICAgIGVsc2U6CiAgICAgICAgICAgICAgICBhc3NlcnQgKGNvZGUsIGRpc3AsIGh0dHBfc3QsIG5leHRfc3QpID09ICgwLCAwLCAyMDAsIDYpCiAgICAgICAgcGFzc2VkICs9IDEKICAgIHJldHVybiBwYXNzZWQKCgpkZWYgbWFpbigpIC0+IE5vbmU6CiAgICB0bXBfZmlsZXM6IGxpc3RbUGF0aF0gPSBbXQogICAgdHJ5OgogICAgICAgIGZuX2NvdW50LCBtYXhfYXJncyA9IGNoZWNrX25vX2NvbGxpc2lvbnMoKQogICAgICAgIGVsZjEgPSBQYXRoKCIvdG1wL2dzX3N2Y19kaXNwYXRjaC5lbGYiKQogICAgICAgIGVsZjIgPSBQYXRoKCIvdG1wL2dzX3N2Y19kaXNwYXRjaF9kZXQuZWxmIikKICAgICAgICB0bXBfZmlsZXMuZXh0ZW5kKFtlbGYxLCBlbGYyXSkKCiAgICAgICAgY29tcGlsZV9ncyhTUkMsIGVsZjEpCiAgICAgICAgY29tcGlsZV9ncyhTUkMsIGVsZjIpCiAgICAgICAgaDEsIGgyID0gc2hhMjU2X2ZpbGUoZWxmMSksIHNoYTI1Nl9maWxlKGVsZjIpCiAgICAgICAgaWYgaDEgIT0gaDI6CiAgICAgICAgICAgIHJhaXNlIFJ1bnRpbWVFcnJvcihmIk5PTl9ERVQ6IHtoMX0gIT0ge2gyfSIpCgogICAgICAgIGksIGQsIG4gPSBjaGVja196ZXJvX2xpYmMoZWxmMSkKICAgICAgICBpZiAoaSwgZCwgbikgIT0gKDAsIDAsIDApOgogICAgICAgICAgICByYWlzZSBSdW50aW1lRXJyb3IoZiJOT1RfWkVST19MSUJDOiBJTlRFUlA9e2l9IERZTj17ZH0gTkVFREVEPXtufSIpCgogICAgICAgIHVuaXRfcGFzcyA9IHJ1bl91bml0X3Rlc3RzKGVsZjEpCiAgICAgICAgZnV6el9wYXNzID0gcnVuX2Z1enpfdGVzdHMoZWxmMSwgMjIwKQogICAgICAgIHRvdGFsID0gdW5pdF9wYXNzICsgZnV6el9wYXNzCiAgICAgICAgcHJpbnQoCiAgICAgICAgICAgIGYiU0VSVklDRV9ESVNQQVRDSDogRk5fQ09VTlQ9e2ZuX2NvdW50fSBNQVhfQVJHUz17bWF4X2FyZ3N9ICIKICAgICAgICAgICAgZiJFTEZfQllURVM9e2VsZjEuc3RhdCgpLnN0X3NpemV9IFNIQTI1Nj17aDFbOjEyXX0gIgogICAgICAgICAgICBmIkRFVD10cnVlIElOVEVSUD17aX0gRFlOX1NFQz17ZH0gTkVFREVEPXtufSAiCiAgICAgICAgICAgIGYiQ09MTElTSU9OUz0wIFVOSVQ9e3VuaXRfcGFzc30ve3VuaXRfcGFzc30gRlVaWj17ZnV6el9wYXNzfS97ZnV6el9wYXNzfSAiCiAgICAgICAgICAgIGYiVE9UQUw9e3RvdGFsfS97dG90YWx9IFBBU1MiCiAgICAgICAgKQogICAgZmluYWxseToKICAgICAgICBmb3IgcCBpbiB0bXBfZmlsZXM6CiAgICAgICAgICAgIGlmIHAuZXhpc3RzKCk6CiAgICAgICAgICAgICAgICBwLnVubGluaygpCgoKaWYgX19uYW1lX18gPT0gIl9fbWFpbl9fIjoKICAgIG1haW4oKQo=\\\',\\n    }\\n    for _flg in list(_EMBS.keys()):\\n        if len(_sys.argv) > 1 and _sys.argv[1] == _flg:\\n            _code = _b64.b64decode(_EMBS[_flg]).decode(\\\'utf-8\\\')\\n            _sys.argv = [_sys.argv[0]] + _sys.argv[2:]\\n            _ns = {\\\'__name__\\\': \\\'__main__\\\', \\\'__file__\\\': __file__, \\\'__package__\\\': None}\\n            exec(compile(_code, _sys.argv[0] + \\\'::\\\' + _flg, \\\'exec\\\'), _ns)\\n            _sys.exit(0)\\n_gs_maybe_dispatch_embedded()\\n# --- End unified runner dispatch ---\\nimport hashlib\\nimport os\\nimport re\\nimport struct\\nimport subprocess\\nfrom pathlib import Path\\n\\nROOT = Path(__file__).resolve().parent.parent\\nCOMPILER = ROOT / "scripts" / "gs-selfhost-compile.sh"\\n\\nNATIVE_CORES = [\\n    (\\n        "native_app_runtime_logic_gs",\\n        ROOT / "integration" / "native-app" / "zero-libc" / "native_app_runtime_logic_gs.gs",\\n        8,\\n        10,\\n    ),\\n    (\\n        "native_app_model_invariants_gs",\\n        ROOT / "integration" / "native-app" / "zero-libc" / "native_app_model_invariants_gs.gs",\\n        8,\\n        10,\\n    ),\\n    (\\n        "native_app_visual_assess",\\n        ROOT / "integration" / "native-app" / "zero-libc" / "native_app_visual_assess.gs",\\n        3,\\n        5,\\n    ),\\n]\\n\\nKEYED_ORDER_GS = ROOT / "integration" / "native-app" / "zero-libc" / "native_app_keyed_order.gs"\\n\\nHTTP_GS_FILES = [\\n    ROOT / "integration" / "http" / "zero-libc" / "gs_http_frontend_observer.gs",\\n    ROOT / "integration" / "http" / "zero-libc" / "gs_http_wallet_client.gs",\\n]\\n\\n\\ndef sha256_file(p: Path) -> str:\\n    return hashlib.sha256(p.read_bytes()).hexdigest()\\n\\n\\ndef check_static_contract(path: Path) -> tuple[int, int]:\\n    src = path.read_text(encoding="utf-8")\\n    fns = re.findall(r"^\\\\s*fn\\\\s+([A-Za-z_][A-Za-z0-9_]*)\\\\s*\\\\(([^)]*)\\\\)", src, re.M)\\n    names = [n for n, _ in fns]\\n    if len(names) != len(set(names)):\\n        dups = sorted({n for n in names if names.count(n) > 1})\\n        raise RuntimeError(f"DUPLICATE_FN_NAMES in {path.name}: {dups}")\\n    max_args = 0\\n    for name, params in fns:\\n        argc = 0 if not params.strip() else len([p for p in params.split(",") if p.strip()])\\n        max_args = max(max_args, argc)\\n    return len(names), max_args\\n\\n\\ndef compile_frame_abi(src: Path, out_path: Path) -> None:\\n    res = subprocess.run(\\n        [\\n            "bash",\\n            str(COMPILER),\\n            str(src),\\n            str(out_path),\\n            "--ordinal", "-1",\\n            "--regions", "1",\\n            "--scalars", "0",\\n            "--geo", "64,0,0,0,0,0,0,0",\\n            "--region-result",\\n        ],\\n        capture_output=True,\\n        text=True,\\n        timeout=90,\\n    )\\n    if res.returncode != 0:\\n        raise RuntimeError(f"compile failed for {src.name}: {res.stdout}\\\\n{res.stderr}")\\n    os.chmod(out_path, 0o755)\\n\\n\\ndef check_zero_libc(elf: Path) -> tuple[int, int, int]:\\n    l_out = subprocess.run(["readelf", "-l", str(elf)], capture_output=True, text=True, check=True).stdout\\n    d_out = subprocess.run(["readelf", "-d", str(elf)], capture_output=True, text=True, check=True).stdout\\n    return l_out.count("INTERP"), l_out.count("DYNAMIC"), d_out.count("NEEDED")\\n\\n\\ndef run_region_elf(elf: Path, words: list[int]) -> list[int]:\\n    padded = words + [0] * (64 - len(words))\\n    payload = struct.pack("<Q", len(padded)) + struct.pack("<" + "i" * len(padded), *padded)\\n    res = subprocess.run(\\n        [str(elf)],\\n        input=payload,\\n        capture_output=True,\\n        env={"PATH": ""},\\n        timeout=10,\\n    )\\n    if res.returncode != 0:\\n        raise RuntimeError(f"unexpected rc={res.returncode} for {elf.name} words={words[:8]}")\\n    if len(res.stdout) < 16:\\n        raise RuntimeError(f"short stdout ({len(res.stdout)} B) for {elf.name}")\\n    nwords = min(8, len(res.stdout) // 4)\\n    return list(struct.unpack("<" + "i" * nwords, res.stdout[: nwords * 4]))\\n\\n\\ndef check_http_sha_manifests() -> int:\\n    sums_path = ROOT / "integration" / "http" / "zero-libc" / "SHA256SUMS"\\n    expected: dict[str, str] = {}\\n    for line in sums_path.read_text(encoding="utf-8").splitlines():\\n        line = line.strip()\\n        if not line:\\n            continue\\n        digest, fname = line.split(None, 1)\\n        expected[fname.strip()] = digest.strip()\\n    checked = 0\\n    for gs_path in HTTP_GS_FILES:\\n        check_static_contract(gs_path)\\n        want = expected.get(gs_path.name)\\n        if not want:\\n            raise RuntimeError(f"MISSING_SHA_ENTRY: {gs_path.name}")\\n        got = sha256_file(gs_path)\\n        if got != want:\\n            raise RuntimeError(f"SHA_MISMATCH for {gs_path.name}: {got} != {want}")\\n        checked += 1\\n    return checked\\n\\n\\ndef main() -> None:\\n    tmp_files: list[Path] = []\\n    try:\\n        http_checked = check_http_sha_manifests()\\n        total_selftest = 0\\n\\n        for name, gs_path, selftest_mode, want_passed in NATIVE_CORES:\\n            check_static_contract(gs_path)\\n            e1 = Path(f"/tmp/gs_t2_{name}_1.elf")\\n            e2 = Path(f"/tmp/gs_t2_{name}_2.elf")\\n            tmp_files.extend([e1, e2])\\n\\n            compile_frame_abi(gs_path, e1)\\n            compile_frame_abi(gs_path, e2)\\n            h1, h2 = sha256_file(e1), sha256_file(e2)\\n            if h1 != h2:\\n                raise RuntimeError(f"NON_DET for {name}: {h1} != {h2}")\\n            i, d, n = check_zero_libc(e1)\\n            if (i, d, n) != (0, 0, 0):\\n                raise RuntimeError(f"NOT_ZERO_LIBC for {name}: INTERP={i} DYN={d} NEEDED={n}")\\n\\n            out = run_region_elf(e1, [selftest_mode])\\n            if out[0] != 0 or out[1] != want_passed:\\n                raise RuntimeError(f"SELFTEST_FAIL for {name}: out={out[:4]} want=(0, {want_passed})")\\n            total_selftest += want_passed\\n            print(f"PASS: {name} DET=true sha12={h1[:12]} INTERP=0 DYN_SEC=0 NEEDED=0 selftest={out[1]}/{want_passed}")\\n\\n        # keyed_order core (mode=0 dedup, mode=1 diff)\\n        check_static_contract(KEYED_ORDER_GS)\\n        k1 = Path("/tmp/gs_t2_keyed_order_1.elf")\\n        k2 = Path("/tmp/gs_t2_keyed_order_2.elf")\\n        tmp_files.extend([k1, k2])\\n        compile_frame_abi(KEYED_ORDER_GS, k1)\\n        compile_frame_abi(KEYED_ORDER_GS, k2)\\n        kh1, kh2 = sha256_file(k1), sha256_file(k2)\\n        if kh1 != kh2:\\n            raise RuntimeError(f"NON_DET for keyed_order: {kh1} != {kh2}")\\n        ki, kd, kn = check_zero_libc(k1)\\n        if (ki, kd, kn) != (0, 0, 0):\\n            raise RuntimeError(f"NOT_ZERO_LIBC for keyed_order: INTERP={ki} DYN={kd} NEEDED={kn}")\\n\\n        dedup_out = run_region_elf(k1, [0, 5, 10, 20, 10, 30, 20])\\n        if dedup_out[0] != 0 or dedup_out[1] != 3:\\n            raise RuntimeError(f"KEYED_DEDUP_FAIL: {dedup_out[:4]}")\\n        diff_out = run_region_elf(k1, [1, 3, 3, 1, 2, 3, 2, 3, 4])\\n        if diff_out[0] != 0 or diff_out[1:4] != [2, 1, 1]:\\n            raise RuntimeError(f"KEYED_DIFF_FAIL: {diff_out[:4]}")\\n        total_selftest += 2\\n        print(f"PASS: native_app_keyed_order DET=true sha12={kh1[:12]} INTERP=0 DYN_SEC=0 NEEDED=0 cases=2/2")\\n        print(f"PASS: integration_http_gs_manifests={http_checked}/2 TOTAL_CASES={total_selftest} OK")\\n    finally:\\n        for p in tmp_files:\\n            try:\\n                p.unlink(missing_ok=True)\\n            except OSError:\\n                pass\\n\\n\\n# --- merged scripts/test-std-src-tier2-wave2.py (--selftest-src-wave2) ---\\nif \\\'--selftest-src-wave2\\\' in __import__(\\\'sys\\\').argv[1:]:\\n    import sys as _sys\\n    _old_argv = _sys.argv[:]\\n    _sys.argv = [_old_argv[0]] + [a for a in _old_argv[1:] if a != \\\'--selftest-src-wave2\\\']\\n    _ns = {\\\'__name__\\\': \\\'__main__\\\', \\\'__file__\\\': \\\'scripts/test-std-integration-tier2.py\\\'}\\n    try:\\n        exec(compile(\\\'#!/usr/bin/env python3\\\\n"""Verify pure-GS zero-libc replacements for retired Tier 2 src/*.mjs files (wave 2).\\\\n\\\\nCovers 15 retired Tier 2 src/ modules:\\\\n  11 from selfhost-pure-gs/gates/src-remaining-mjs-w2-closeout/\\\\n  + 4 from selfhost-pure-gs/gates/src-adapters-policy-closeout/\\\\n  + master gate src_remaining_mjs_w2_master_gate.gs\\\\n\\\\nBuilds temporary zero-libc ELF64 binaries strictly into /tmp/ and removes them in finally:.\\\\n"""\\\\n# --- Unified runner subcommand dispatch (consolidated Python wrappers) ---\\\\ndef _gs_maybe_dispatch_embedded() -> None:\\\\n    import base64 as _b64, sys as _sys\\\\n    _EMBS = {\\\\n    \\\\\\\'--wave3\\\\\\\': \\\\\\\'IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwoiIiJWZXJpZnkgcHVyZS1HUyB6ZXJvLWxpYmMgcmVwbGFjZW1lbnRzIGZvciByZXRpcmVkIFRpZXIgMiBzcmMvKi5tanMgZmlsZXMgKHdhdmUgMyBmaW5hbCkuCgpDb3ZlcnMgdGhlIHJlbWFpbmluZyAxOCBUaWVyIDIgc3JjLyBtb2R1bGVzIHRvIGJyaW5nIE9SSUdJTl9NQUlOX01KU19DT1VOVCAyMyAtPiA1IChUaWVyIDMgb25seSk6CiAgLSAxMiBwb2xpY3kgY29yZXMgZnJvbSBzZWxmaG9zdC1wdXJlLWdzL2dhdGVzL3NyYy1yZW1haW5pbmctbWpzLWNsb3Nlb3V0LwogIC0gMiBwb2xpY3kgY29yZXMgZnJvbSBzZWxmaG9zdC1wdXJlLWdzL2dhdGVzL3NyYy1hZGFwdGVycy1wb2xpY3ktY2xvc2VvdXQvICh0eXBlc2NyaXB0LCBuYXRpdmUtcGFyc2VyKQogIC0gMyBjb3JlIG1vZHVsZXMgZnJvbSBzZWxmaG9zdC1wdXJlLWdzL2dhdGVzL3NyYy1yZXNpZHVhbC1jbG9zZW91dC8gKG5hdGl2ZS1wYXRoLCBuYXRpdmUtb3JkZXJlZC1wYWdlLCBuYXRpdmUtdmVjdG9yKQogIC0gMSBjb3JlIGVuZ2luZSBmcm9tIHNlbGZob3N0LXB1cmUtZ3MvZ2F0ZXMvZXZvbHV0aW9uLWVuZ2luZS1ncy8gKGV2b2x1dGlvbikKICArIG1hc3RlciBnYXRlIHNyY19yZW1haW5pbmdfbWpzX21hc3Rlcl9nYXRlLmdzCgpCdWlsZHMgdGVtcG9yYXJ5IHplcm8tbGliYyBFTEY2NCBiaW5hcmllcyBzdHJpY3RseSBpbnRvIC90bXAvIGFuZCByZW1vdmVzIHRoZW0gaW4gZmluYWxseTouCiIiIgppbXBvcnQgaGFzaGxpYgppbXBvcnQgb3MKaW1wb3J0IHJlCmltcG9ydCBzdHJ1Y3QKaW1wb3J0IHN1YnByb2Nlc3MKZnJvbSBwYXRobGliIGltcG9ydCBQYXRoCgpST09UID0gUGF0aChfX2ZpbGVfXykucmVzb2x2ZSgpLnBhcmVudC5wYXJlbnQKQ09NUElMRVIgPSBST09UIC8gInNjcmlwdHMiIC8gImdzLXNlbGZob3N0LWNvbXBpbGUuc2giClJFTV9ESVIgPSBST09UIC8gInNlbGZob3N0LXB1cmUtZ3MiIC8gImdhdGVzIiAvICJzcmMtcmVtYWluaW5nLW1qcy1jbG9zZW91dCIKQURfRElSID0gUk9PVCAvICJzZWxmaG9zdC1wdXJlLWdzIiAvICJnYXRlcyIgLyAic3JjLWFkYXB0ZXJzLXBvbGljeS1jbG9zZW91dCIKUkVTX0RJUiA9IFJPT1QgLyAic2VsZmhvc3QtcHVyZS1ncyIgLyAiZ2F0ZXMiIC8gInNyYy1yZXNpZHVhbC1jbG9zZW91dCIKRVZPX0RJUiA9IFJPT1QgLyAic2VsZmhvc3QtcHVyZS1ncyIgLyAiZ2F0ZXMiIC8gImV2b2x1dGlvbi1lbmdpbmUtZ3MiCgpQT0xJQ1lfVEFSR0VUUyA9IFsKICAgICgic3JjL25hdGl2ZS1jb2RlZ2VuLm1qcyIsIFJFTV9ESVIgLyAibmF0aXZlX2NvZGVnZW5fcG9saWN5LmdzIiksCiAgICAoInNyYy9uYXRpdmUtbGFuZ3VhZ2UubWpzIiwgUkVNX0RJUiAvICJuYXRpdmVfbGFuZ3VhZ2VfcG9saWN5LmdzIiksCiAgICAoInNyYy9uYXRpdmUtbGluZWFyLm1qcyIsIFJFTV9ESVIgLyAibmF0aXZlX2xpbmVhcl9wb2xpY3kuZ3MiKSwKICAgICgic3JjL25hdGl2ZS1tYWNoaW5lLWxpbnV4LWZyb250ZW5kLm1qcyIsIFJFTV9ESVIgLyAibmF0aXZlX21hY2hpbmVfbGludXhfZnJvbnRlbmRfcG9saWN5LmdzIiksCiAgICAoInNyYy9uYXRpdmUtbWFjaGluZS1saW51eC5tanMiLCBSRU1fRElSIC8gIm5hdGl2ZV9tYWNoaW5lX2xpbnV4X3BvbGljeS5ncyIpLAogICAgKCJzcmMvbmF0aXZlLXBhcnNlci1ncmFwaC5tanMiLCBSRU1fRElSIC8gIm5hdGl2ZV9wYXJzZXJfZ3JhcGhfcG9saWN5LmdzIiksCiAgICAoInNyYy9uYXRpdmUtcHJpbWFyeS1kaXJlY3RvcnkubWpzIiwgUkVNX0RJUiAvICJuYXRpdmVfcHJpbWFyeV9kaXJlY3RvcnlfcG9saWN5LmdzIiksCiAgICAoInNyYy9uYXRpdmUtcHJvb2YubWpzIiwgUkVNX0RJUiAvICJuYXRpdmVfcHJvb2ZfcG9saWN5LmdzIiksCiAgICAoInNyYy9uYXRpdmUtcmFzdGVyLm1qcyIsIFJFTV9ESVIgLyAibmF0aXZlX3Jhc3Rlcl9wb2xpY3kuZ3MiKSwKICAgICgic3JjL25hdGl2ZS1yZWNvcmQtYnVmZmVyLm1qcyIsIFJFTV9ESVIgLyAibmF0aXZlX3JlY29yZF9idWZmZXJfcG9saWN5LmdzIiksCiAgICAoInNyYy9uYXRpdmUtc291cmNlLXZpZXcubWpzIiwgUkVNX0RJUiAvICJuYXRpdmVfc291cmNlX3ZpZXdfcG9saWN5LmdzIiksCiAgICAoInNyYy9zbmFwc2hvdC5tanMiLCBSRU1fRElSIC8gInNuYXBzaG90X3BvbGljeS5ncyIpLAogICAgKCJzcmMvYWRhcHRlcnMvdHlwZXNjcmlwdC5tanMiLCBBRF9ESVIgLyAiYWRhcHRlcl90eXBlc2NyaXB0X3BvbGljeS5ncyIpLAogICAgKCJzcmMvbmF0aXZlLXBhcnNlci5tanMiLCBBRF9ESVIgLyAic3JjX25hdGl2ZV9wYXJzZXJfcG9saWN5LmdzIiksCl0KCk1BU1RFUl9HQVRFID0gUkVNX0RJUiAvICJzcmNfcmVtYWluaW5nX21qc19tYXN0ZXJfZ2F0ZS5ncyIKCgpkZWYgc2hhMjU2X2ZpbGUocDogUGF0aCkgLT4gc3RyOgogICAgcmV0dXJuIGhhc2hsaWIuc2hhMjU2KHAucmVhZF9ieXRlcygpKS5oZXhkaWdlc3QoKQoKCmRlZiBwYXJzZV9wb2xpY3lfbWV0YShnc19wYXRoOiBQYXRoKSAtPiB0dXBsZVtpbnQsIGludCwgaW50LCBpbnQsIGludCwgaW50LCBpbnRdOgogICAgc3JjID0gZ3NfcGF0aC5yZWFkX3RleHQoZW5jb2Rpbmc9InV0Zi04IikKICAgIG1faW52ID0gcmUuc2VhcmNoKAogICAgICAgIHIiSW52YXJpYW50OlxzKmxvYz0oXGQrKSxccypieXRlcz0oXGQrKSxccypmbnM9KFxkKyksXHMqY2xhc3Nlcz0oXGQrKSxccyppbXBvcnRzPShcZCspIiwKICAgICAgICBzcmMsCiAgICApCiAgICBpZiBub3QgbV9pbnY6CiAgICAgICAgcmFpc2UgUnVudGltZUVycm9yKGYiTUlTU0lOR19JTlZBUklBTlQgaW4ge2dzX3BhdGh9IikKICAgIGxvYywgbmJ5dGVzLCBmbnMsIGNscywgaW1wID0gKGludCh4KSBmb3IgeCBpbiBtX2ludi5ncm91cHMoKSkKICAgIG1fc2NvcmUgPSByZS5zZWFyY2gociJcKFwobG9jIFwqIChcZCspXCkgXCsgZm5zIFwrIChcZCspXCkiLCBzcmMpCiAgICBpZiBub3QgbV9zY29yZToKICAgICAgICByYWlzZSBSdW50aW1lRXJyb3IoZiJNSVNTSU5HX1NDT1JFX0ZPUk1VTEEgaW4ge2dzX3BhdGh9IikKICAgIG11bHQsIG9mZnNldCA9IGludChtX3Njb3JlLmdyb3VwKDEpKSwgaW50KG1fc2NvcmUuZ3JvdXAoMikpCiAgICByZXR1cm4gbG9jLCBuYnl0ZXMsIGZucywgY2xzLCBpbXAsIG11bHQsIG9mZnNldAoKCmRlZiBjb21waWxlX3NjYWxhcihzcmM6IFBhdGgsIG91dF9wYXRoOiBQYXRoLCBzY2FsYXJzOiBpbnQgPSA4KSAtPiBOb25lOgogICAgcmVzID0gc3VicHJvY2Vzcy5ydW4oCiAgICAgICAgWwogICAgICAgICAgICAiYmFzaCIsCiAgICAgICAgICAgIHN0cihDT01QSUxFUiksCiAgICAgICAgICAgIHN0cihzcmMpLAogICAgICAgICAgICBzdHIob3V0X3BhdGgpLAogICAgICAgICAgICAiLS1vcmRpbmFsIiwgIi0xIiwKICAgICAgICAgICAgIi0tcmVnaW9ucyIsICIwIiwKICAgICAgICAgICAgIi0tc2NhbGFycyIsIHN0cihzY2FsYXJzKSwKICAgICAgICAgICAgIi0tc2NhbGFyLXJlc3VsdCIsCiAgICAgICAgXSwKICAgICAgICBjYXB0dXJlX291dHB1dD1UcnVlLAogICAgICAgIHRleHQ9VHJ1ZSwKICAgICAgICB0aW1lb3V0PTkwLAogICAgKQogICAgaWYgcmVzLnJldHVybmNvZGUgIT0gMDoKICAgICAgICByYWlzZSBSdW50aW1lRXJyb3IoZiJjb21waWxlIGZhaWxlZCBmb3Ige3NyYy5uYW1lfToge3Jlcy5zdGRvdXR9XG57cmVzLnN0ZGVycn0iKQogICAgb3MuY2htb2Qob3V0X3BhdGgsIDBvNzU1KQoKCmRlZiBjaGVja196ZXJvX2xpYmMoZWxmOiBQYXRoKSAtPiB0dXBsZVtpbnQsIGludCwgaW50XToKICAgIGxfb3V0ID0gc3VicHJvY2Vzcy5ydW4oWyJyZWFkZWxmIiwgIi1sIiwgc3RyKGVsZildLCBjYXB0dXJlX291dHB1dD1UcnVlLCB0ZXh0PVRydWUsIGNoZWNrPVRydWUpLnN0ZG91dAogICAgZF9vdXQgPSBzdWJwcm9jZXNzLnJ1bihbInJlYWRlbGYiLCAiLWQiLCBzdHIoZWxmKV0sIGNhcHR1cmVfb3V0cHV0PVRydWUsIHRleHQ9VHJ1ZSwgY2hlY2s9VHJ1ZSkuc3Rkb3V0CiAgICByZXR1cm4gbF9vdXQuY291bnQoIklOVEVSUCIpLCBsX291dC5jb3VudCgiRFlOQU1JQyIpLCBkX291dC5jb3VudCgiTkVFREVEIikKCgpkZWYgcnVuX3NjYWxhcihlbGY6IFBhdGgsIHNjYWxhcnM6IGludCwgKmFyZ3M6IGludCkgLT4gaW50OgogICAgcGFkZGVkID0gbGlzdChhcmdzKSArIFswXSAqIChzY2FsYXJzIC0gbGVuKGFyZ3MpKQogICAgcGF5bG9hZCA9IHN0cnVjdC5wYWNrKGYiPHtzY2FsYXJzfXEiLCAqcGFkZGVkWzpzY2FsYXJzXSkKICAgIHJlcyA9IHN1YnByb2Nlc3MucnVuKAogICAgICAgIFtzdHIoZWxmKV0sCiAgICAgICAgaW5wdXQ9cGF5bG9hZCwKICAgICAgICBjYXB0dXJlX291dHB1dD1UcnVlLAogICAgICAgIGVudj17IlBBVEgiOiAiIn0sCiAgICAgICAgdGltZW91dD0xMCwKICAgICkKICAgIGlmIHJlcy5yZXR1cm5jb2RlICE9IDA6CiAgICAgICAgcmFpc2UgUnVudGltZUVycm9yKGYidW5leHBlY3RlZCByYz17cmVzLnJldHVybmNvZGV9IGZvciB7ZWxmLm5hbWV9IGFyZ3M9e2FyZ3N9IikKICAgIGlmIGxlbihyZXMuc3Rkb3V0KSAhPSA4OgogICAgICAgIHJhaXNlIFJ1bnRpbWVFcnJvcihmInVuZXhwZWN0ZWQgc3Rkb3V0IGxlbj17bGVuKHJlcy5zdGRvdXQpfSBmb3Ige2VsZi5uYW1lfSIpCiAgICByZXR1cm4gc3RydWN0LnVucGFjaygiPHEiLCByZXMuc3Rkb3V0KVswXQoKCmRlZiB2ZXJpZnlfZGV0X3plcm9fbGliYyhnc19wYXRoOiBQYXRoLCB0YWc6IHN0ciwgc2NhbGFyczogaW50LCB0bXBfZmlsZXM6IGxpc3RbUGF0aF0pIC0+IHR1cGxlW1BhdGgsIHN0cl06CiAgICBpZiBub3QgZ3NfcGF0aC5pc19maWxlKCk6CiAgICAgICAgcmFpc2UgUnVudGltZUVycm9yKGYiTUlTU0lOR19HUzoge2dzX3BhdGh9IikKICAgIGUxID0gUGF0aChmIi90bXAvZ3NfdDJ3M197dGFnfV8xLmVsZiIpCiAgICBlMiA9IFBhdGgoZiIvdG1wL2dzX3QydzNfe3RhZ31fMi5lbGYiKQogICAgdG1wX2ZpbGVzLmV4dGVuZChbZTEsIGUyXSkKICAgIGNvbXBpbGVfc2NhbGFyKGdzX3BhdGgsIGUxLCBzY2FsYXJzPXNjYWxhcnMpCiAgICBjb21waWxlX3NjYWxhcihnc19wYXRoLCBlMiwgc2NhbGFycz1zY2FsYXJzKQogICAgaDEsIGgyID0gc2hhMjU2X2ZpbGUoZTEpLCBzaGEyNTZfZmlsZShlMikKICAgIGlmIGgxICE9IGgyOgogICAgICAgIHJhaXNlIFJ1bnRpbWVFcnJvcihmIk5PTl9ERVQgZm9yIHtnc19wYXRoLm5hbWV9OiB7aDF9ICE9IHtoMn0iKQogICAgaSwgZCwgbiA9IGNoZWNrX3plcm9fbGliYyhlMSkKICAgIGlmIChpLCBkLCBuKSAhPSAoMCwgMCwgMCk6CiAgICAgICAgcmFpc2UgUnVudGltZUVycm9yKGYiTk9UX1pFUk9fTElCQyBmb3Ige2dzX3BhdGgubmFtZX06IElOVEVSUD17aX0gRFlOPXtkfSBORUVERUQ9e259IikKICAgIHJldHVybiBlMSwgaDEKCgpkZWYgbWFpbigpIC0+IE5vbmU6CiAgICB0bXBfZmlsZXM6IGxpc3RbUGF0aF0gPSBbXQogICAgdW5pcXVlX3NoYXM6IHNldFtzdHJdID0gc2V0KCkKICAgIHBhc3NlZF9jaGVja3MgPSAwCiAgICB0cnk6CiAgICAgICAgIyAxLiAxNCBwb2xpY3ktaW52YXJpYW50IGNvcmVzCiAgICAgICAgZm9yIGlkeCwgKG1qc19yZWwsIGdzX3BhdGgpIGluIGVudW1lcmF0ZShQT0xJQ1lfVEFSR0VUUyk6CiAgICAgICAgICAgIGxvYywgbmJ5dGVzLCBmbnMsIGNscywgaW1wLCBtdWx0LCBvZmZzZXQgPSBwYXJzZV9wb2xpY3lfbWV0YShnc19wYXRoKQogICAgICAgICAgICBlMSwgaDEgPSB2ZXJpZnlfZGV0X3plcm9fbGliYyhnc19wYXRoLCBmInBvbF97aWR4fSIsIDgsIHRtcF9maWxlcykKICAgICAgICAgICAgYXNzZXJ0IHJ1bl9zY2FsYXIoZTEsIDgsIDAsIGxvYywgbmJ5dGVzLCBmbnMsIGNscywgaW1wKSA9PSAwLCBmInttanNfcmVsfSBleGFjdCBmYWlsIgogICAgICAgICAgICBhc3NlcnQgcnVuX3NjYWxhcihlMSwgOCwgMCwgbG9jICsgMSwgbmJ5dGVzLCBmbnMsIGNscywgaW1wKSA9PSAxMDEsIGYie21qc19yZWx9IGxvYyB0YW1wZXIgZmFpbCIKICAgICAgICAgICAgYXNzZXJ0IHJ1bl9zY2FsYXIoZTEsIDgsIDAsIGxvYywgbmJ5dGVzICsgMSwgZm5zLCBjbHMsIGltcCkgPT0gMTAyLCBmInttanNfcmVsfSBieXRlcyB0YW1wZXIgZmFpbCIKICAgICAgICAgICAgd2FudF9zY29yZSA9IChsb2MgKiBtdWx0KSArIGZucyArIG9mZnNldAogICAgICAgICAgICBhc3NlcnQgcnVuX3NjYWxhcihlMSwgOCwgMSwgbG9jLCBmbnMpID09IHdhbnRfc2NvcmUsIGYie21qc19yZWx9IHNjb3JlIGZhaWwiCiAgICAgICAgICAgIGFzc2VydCBydW5fc2NhbGFyKGUxLCA4LCA5OSwgMCwgMCkgPT0gMjAxLCBmInttanNfcmVsfSB1bmtub3duIG9wIGZhaWwiCiAgICAgICAgICAgIHVuaXF1ZV9zaGFzLmFkZChoMSkKICAgICAgICAgICAgcGFzc2VkX2NoZWNrcyArPSA1CiAgICAgICAgICAgIHByaW50KGYiUEFTUzoge2dzX3BhdGgubmFtZX0gKHttanNfcmVsfSkgREVUPXRydWUgc2hhMTI9e2gxWzoxMl19IElOVEVSUD0wIERZTl9TRUM9MCBORUVERUQ9MCBjaGVja3M9NS81IikKCiAgICAgICAgIyAyLiBzcmMvbmF0aXZlLXBhdGgubWpzIC0+IG5hdGl2ZV9wYXRoX2NvcmUuZ3MgKDMgc2NhbGFycykKICAgICAgICBnc19wYXRoID0gUkVTX0RJUiAvICJuYXRpdmVfcGF0aF9jb3JlLmdzIgogICAgICAgIGUxLCBoMSA9IHZlcmlmeV9kZXRfemVyb19saWJjKGdzX3BhdGgsICJwYXRoIiwgMywgdG1wX2ZpbGVzKQogICAgICAgIGFzc2VydCBydW5fc2NhbGFyKGUxLCAzLCAwLCAwLCAwKSA9PSAwLCAibmF0aXZlLXBhdGggc2VsZnRlc3QgZmFpbCIKICAgICAgICBhc3NlcnQgcnVuX3NjYWxhcihlMSwgMywgMSwgMiwgMCkgPT0gNiwgIm5hdGl2ZS1wYXRoIGN1YmljIGFyaXR5IGZhaWwiCiAgICAgICAgYXNzZXJ0IHJ1bl9zY2FsYXIoZTEsIDMsIDIsIDAsIDApID09IDEsICJuYXRpdmUtcGF0aCBtb3ZlIHRyYW5zaXRpb24gZmFpbCIKICAgICAgICBhc3NlcnQgcnVuX3NjYWxhcihlMSwgMywgMywgMCwgMCkgPT0gOTMwMiwgIm5hdGl2ZS1wYXRoIGNvcmVfaWQgZmFpbCIKICAgICAgICBhc3NlcnQgcnVuX3NjYWxhcihlMSwgMywgOTksIDAsIDApID09IDExLCAibmF0aXZlLXBhdGggdW5rbm93biBtb2RlIGZhaWwiCiAgICAgICAgdW5pcXVlX3NoYXMuYWRkKGgxKQogICAgICAgIHBhc3NlZF9jaGVja3MgKz0gNQogICAgICAgIHByaW50KGYiUEFTUzoge2dzX3BhdGgubmFtZX0gKHNyYy9uYXRpdmUtcGF0aC5tanMpIERFVD10cnVlIHNoYTEyPXtoMVs6MTJdfSBJTlRFUlA9MCBEWU5fU0VDPTAgTkVFREVEPTAgY2hlY2tzPTUvNSIpCgogICAgICAgICMgMy4gc3JjL25hdGl2ZS1vcmRlcmVkLXBhZ2UubWpzIC0+IG5hdGl2ZV9vcmRlcmVkX3BhZ2VfY29yZS5ncyAoNSBzY2FsYXJzKQogICAgICAgIGdzX3BhdGggPSBSRVNfRElSIC8gIm5hdGl2ZV9vcmRlcmVkX3BhZ2VfY29yZS5ncyIKICAgICAgICBlMSwgaDEgPSB2ZXJpZnlfZGV0X3plcm9fbGliYyhnc19wYXRoLCAib3BhZ2UiLCA1LCB0bXBfZmlsZXMpCiAgICAgICAgYXNzZXJ0IHJ1bl9zY2FsYXIoZTEsIDUsIDAsIDAsIDAsIDAsIDApID09IDAsICJuYXRpdmUtb3JkZXJlZC1wYWdlIHNlbGZ0ZXN0IGZhaWwiCiAgICAgICAgYXNzZXJ0IHJ1bl9zY2FsYXIoZTEsIDUsIDEsIDE2LCAxLCAyLCA4KSA9PSAwLCAibmF0aXZlLW9yZGVyZWQtcGFnZSB2YWxpZCBndWFyZCBmYWlsIgogICAgICAgIGFzc2VydCBydW5fc2NhbGFyKGUxLCA1LCAxLCAxNiwgMSwgMiwgOSkgPT0gMjUsICJuYXRpdmUtb3JkZXJlZC1wYWdlIG9vYiB0YW1wZXIgZmFpbCIKICAgICAgICBhc3NlcnQgcnVuX3NjYWxhcihlMSwgNSwgMywgMCwgMCwgMCwgMCkgPT0gOTMwMywgIm5hdGl2ZS1vcmRlcmVkLXBhZ2UgY29yZV9pZCBmYWlsIgogICAgICAgIGFzc2VydCBydW5fc2NhbGFyKGUxLCA1LCA5OSwgMCwgMCwgMCwgMCkgPT0gMTEsICJuYXRpdmUtb3JkZXJlZC1wYWdlIHVua25vd24gbW9kZSBmYWlsIgogICAgICAgIHVuaXF1ZV9zaGFzLmFkZChoMSkKICAgICAgICBwYXNzZWRfY2hlY2tzICs9IDUKICAgICAgICBwcmludChmIlBBU1M6IHtnc19wYXRoLm5hbWV9IChzcmMvbmF0aXZlLW9yZGVyZWQtcGFnZS5tanMpIERFVD10cnVlIHNoYTEyPXtoMVs6MTJdfSBJTlRFUlA9MCBEWU5fU0VDPTAgTkVFREVEPTAgY2hlY2tzPTUvNSIpCgogICAgICAgICMgNC4gc3JjL25hdGl2ZS12ZWN0b3IubWpzIC0+IG5hdGl2ZV92ZWN0b3JfY29yZS5ncyAoNiBzY2FsYXJzKQogICAgICAgIGdzX3BhdGggPSBSRVNfRElSIC8gIm5hdGl2ZV92ZWN0b3JfY29yZS5ncyIKICAgICAgICBlMSwgaDEgPSB2ZXJpZnlfZGV0X3plcm9fbGliYyhnc19wYXRoLCAidmVjIiwgNiwgdG1wX2ZpbGVzKQogICAgICAgIGFzc2VydCBydW5fc2NhbGFyKGUxLCA2LCAwLCAwLCAwLCAwLCAwLCAwKSA9PSAwLCAibmF0aXZlLXZlY3RvciBzZWxmdGVzdCBmYWlsIgogICAgICAgIGFzc2VydCBydW5fc2NhbGFyKGUxLCA2LCAxLCAxNTAsIDEwMCwgMCwgMCwgMCkgPT0gMTAwLCAibmF0aXZlLXZlY3RvciBjbGFtcCBmYWlsIgogICAgICAgIGFzc2VydCBydW5fc2NhbGFyKGUxLCA2LCAyLCAwLCAxLCAyLCAzLCA1KSA9PSAxLCAibmF0aXZlLXZlY3RvciB2aXMgZmFpbCIKICAgICAgICBhc3NlcnQgcnVuX3NjYWxhcihlMSwgNiwgMywgMCwgMCwgMCwgMCwgMCkgPT0gOTMwMSwgIm5hdGl2ZS12ZWN0b3IgY29yZV9pZCBmYWlsIgogICAgICAgIGFzc2VydCBydW5fc2NhbGFyKGUxLCA2LCA5OSwgMCwgMCwgMCwgMCwgMCkgPT0gMTEsICJuYXRpdmUtdmVjdG9yIHVua25vd24gbW9kZSBmYWlsIgogICAgICAgIHVuaXF1ZV9zaGFzLmFkZChoMSkKICAgICAgICBwYXNzZWRfY2hlY2tzICs9IDUKICAgICAgICBwcmludChmIlBBU1M6IHtnc19wYXRoLm5hbWV9IChzcmMvbmF0aXZlLXZlY3Rvci5tanMpIERFVD10cnVlIHNoYTEyPXtoMVs6MTJdfSBJTlRFUlA9MCBEWU5fU0VDPTAgTkVFREVEPTAgY2hlY2tzPTUvNSIpCgogICAgICAgICMgNS4gc3JjL2V2b2x1dGlvbi5tanMgLT4gZ3NfZXZvX2NvcmVfZW5naW5lLmdzICg4IHNjYWxhcnMpCiAgICAgICAgZ3NfcGF0aCA9IEVWT19ESVIgLyAiZ3NfZXZvX2NvcmVfZW5naW5lLmdzIgogICAgICAgIGUxLCBoMSA9IHZlcmlmeV9kZXRfemVyb19saWJjKGdzX3BhdGgsICJldm8iLCA4LCB0bXBfZmlsZXMpCiAgICAgICAgYXNzZXJ0IHJ1bl9zY2FsYXIoZTEsIDgsIDEsIDEsIDAsIDAsIDEsIDEsIDEsIDEwMCkgPT0gMCwgImV2b2x1dGlvbiBleGFjdCBmYWlsIgogICAgICAgIGFzc2VydCBydW5fc2NhbGFyKGUxLCA4LCAwLCAxLCAwLCAwLCAxLCAxLCAxLCAxMDApID09IDExLCAiZXZvbHV0aW9uIHNjaGVtYSB0YW1wZXIgZmFpbCIKICAgICAgICBhc3NlcnQgcnVuX3NjYWxhcihlMSwgOCwgMSwgMSwgMCwgMCwgMSwgMSwgMCwgMTAwKSA9PSAxOSwgImV2b2x1dGlvbiBzdG9yZV9wYXRoIHRhbXBlciBmYWlsIgogICAgICAgIGFzc2VydCBydW5fc2NhbGFyKGUxLCA4LCAxLCAxLCAwLCAwLCAxLCAxLCAxLCAwKSA9PSAxMiwgImV2b2x1dGlvbiBidWRnZXQgdGFtcGVyIGZhaWwiCiAgICAgICAgdW5pcXVlX3NoYXMuYWRkKGgxKQogICAgICAgIHBhc3NlZF9jaGVja3MgKz0gNAogICAgICAgIHByaW50KGYiUEFTUzoge2dzX3BhdGgubmFtZX0gKHNyYy9ldm9sdXRpb24ubWpzKSBERVQ9dHJ1ZSBzaGExMj17aDFbOjEyXX0gSU5URVJQPTAgRFlOX1NFQz0wIE5FRURFRD0wIGNoZWNrcz00LzQiKQoKICAgICAgICAjIDYuIE1hc3RlciBnYXRlIGZvciBzcmMtcmVtYWluaW5nLW1qcy1jbG9zZW91dCAoMTIgbW9kdWxlcykKICAgICAgICBtMSwgbWgxID0gdmVyaWZ5X2RldF96ZXJvX2xpYmMoTUFTVEVSX0dBVEUsICJtYXN0ZXIiLCA4LCB0bXBfZmlsZXMpCiAgICAgICAgYXNzZXJ0IHJ1bl9zY2FsYXIobTEsIDgsIDAsIDEyLCA0MDk1LCAxLCAxLCAxMywgMjMyNDgpID09IDAsICJtYXN0ZXIgZ2F0ZSBvayBmYWlsIgogICAgICAgIGFzc2VydCBydW5fc2NhbGFyKG0xLCA4LCAwLCAxMSwgNDA5NSwgMSwgMSwgMTMsIDIzMjQ4KSA9PSAxMDEsICJtYXN0ZXIgZ2F0ZSBjb3VudCB0YW1wZXIgZmFpbCIKICAgICAgICBhc3NlcnQgcnVuX3NjYWxhcihtMSwgOCwgMCwgMTIsIDQwOTQsIDEsIDEsIDEzLCAyMzI0OCkgPT0gMTAyLCAibWFzdGVyIGdhdGUgbWFzayB0YW1wZXIgZmFpbCIKICAgICAgICBhc3NlcnQgcnVuX3NjYWxhcihtMSwgOCwgMSwgMTMsIDApID09IDEsICJtYXN0ZXIgZ2F0ZSBzdW1tYXJ5IGZhaWwiCiAgICAgICAgYXNzZXJ0IHJ1bl9zY2FsYXIobTEsIDgsIDk5LCAwKSA9PSAyMDEsICJtYXN0ZXIgZ2F0ZSB1bmtub3duIG9wIGZhaWwiCiAgICAgICAgdW5pcXVlX3NoYXMuYWRkKG1oMSkKICAgICAgICBwYXNzZWRfY2hlY2tzICs9IDUKICAgICAgICBwcmludChmIlBBU1M6IHtNQVNURVJfR0FURS5uYW1lfSBERVQ9dHJ1ZSBzaGExMj17bWgxWzoxMl19IElOVEVSUD0wIERZTl9TRUM9MCBORUVERUQ9MCBjaGVja3M9NS81IikKCiAgICAgICAgcHJpbnQoZiJQQVNTOiBzcmNfdGllcjJfd2F2ZTM9MTgvMTggVU5JUVVFX1NIQVM9e2xlbih1bmlxdWVfc2hhcyl9LzE5IFRPVEFMX0NIRUNLUz17cGFzc2VkX2NoZWNrc30gT0siKQogICAgZmluYWxseToKICAgICAgICBmb3IgcCBpbiB0bXBfZmlsZXM6CiAgICAgICAgICAgIHRyeToKICAgICAgICAgICAgICAgIHAudW5saW5rKG1pc3Npbmdfb2s9VHJ1ZSkKICAgICAgICAgICAgZXhjZXB0IE9TRXJyb3I6CiAgICAgICAgICAgICAgICBwYXNzCgoKaWYgX19uYW1lX18gPT0gIl9fbWFpbl9fIjoKICAgIG1haW4oKQo=\\\\\\\',\\\\n    }\\\\n    for _flg in list(_EMBS.keys()):\\\\n        if len(_sys.argv) > 1 and _sys.argv[1] == _flg:\\\\n            _code = _b64.b64decode(_EMBS[_flg]).decode(\\\\\\\'utf-8\\\\\\\')\\\\n            _sys.argv = [_sys.argv[0]] + _sys.argv[2:]\\\\n            _ns = {\\\\\\\'__name__\\\\\\\': \\\\\\\'__main__\\\\\\\', \\\\\\\'__file__\\\\\\\': __file__, \\\\\\\'__package__\\\\\\\': None}\\\\n            exec(compile(_code, _sys.argv[0] + \\\\\\\'::\\\\\\\' + _flg, \\\\\\\'exec\\\\\\\'), _ns)\\\\n            _sys.exit(0)\\\\n_gs_maybe_dispatch_embedded()\\\\n# --- End unified runner dispatch ---\\\\nimport hashlib\\\\nimport os\\\\nimport re\\\\nimport struct\\\\nimport subprocess\\\\nfrom pathlib import Path\\\\n\\\\nROOT = Path(__file__).resolve().parent.parent\\\\nCOMPILER = ROOT / "scripts" / "gs-selfhost-compile.sh"\\\\nW2_DIR = ROOT / "selfhost-pure-gs" / "gates" / "src-remaining-mjs-w2-closeout"\\\\nAD_DIR = ROOT / "selfhost-pure-gs" / "gates" / "src-adapters-policy-closeout"\\\\n\\\\nTARGETS = [\\\\n    ("src/native-affine.mjs", W2_DIR / "native_affine_mjs_policy.gs"),\\\\n    ("src/native-curve.mjs", W2_DIR / "native_curve_policy.gs"),\\\\n    ("src/native-index-search.mjs", W2_DIR / "native_index_search_policy.gs"),\\\\n    ("src/native-layout.mjs", W2_DIR / "native_layout_mjs_policy.gs"),\\\\n    ("src/native-material.mjs", W2_DIR / "native_material_policy.gs"),\\\\n    ("src/native-motion.mjs", W2_DIR / "native_motion_mjs_policy.gs"),\\\\n    ("src/native-raster-geometry.mjs", W2_DIR / "native_raster_geometry_policy.gs"),\\\\n    ("src/native-raster-pixels.mjs", W2_DIR / "native_raster_pixels_policy.gs"),\\\\n    ("src/selfhost/bootstrap-targets.mjs", W2_DIR / "selfhost_bootstrap_targets_policy.gs"),\\\\n    ("src/selfhost/describe.mjs", W2_DIR / "selfhost_describe_policy.gs"),\\\\n    ("src/selfhost/modules.mjs", W2_DIR / "selfhost_modules_policy.gs"),\\\\n    ("src/graph.mjs", AD_DIR / "src_graph_policy.gs"),\\\\n    ("src/native-module-index.mjs", AD_DIR / "src_native_module_index_policy.gs"),\\\\n    ("src/native-semantics.mjs", AD_DIR / "src_native_semantics_policy.gs"),\\\\n    ("src/zero-dep-schema.mjs", AD_DIR / "src_zero_dep_schema_policy.gs"),\\\\n]\\\\n\\\\nMASTER_GATE = W2_DIR / "src_remaining_mjs_w2_master_gate.gs"\\\\n\\\\n\\\\ndef sha256_file(p: Path) -> str:\\\\n    return hashlib.sha256(p.read_bytes()).hexdigest()\\\\n\\\\n\\\\ndef parse_policy_meta(gs_path: Path) -> tuple[int, int, int, int, int, int, int]:\\\\n    src = gs_path.read_text(encoding="utf-8")\\\\n    m_inv = re.search(\\\\n        r"Invariant:\\\\\\\\s*loc=(\\\\\\\\d+),\\\\\\\\s*bytes=(\\\\\\\\d+),\\\\\\\\s*fns=(\\\\\\\\d+),\\\\\\\\s*classes=(\\\\\\\\d+),\\\\\\\\s*imports=(\\\\\\\\d+)",\\\\n        src,\\\\n    )\\\\n    if not m_inv:\\\\n        raise RuntimeError(f"MISSING_INVARIANT in {gs_path}")\\\\n    loc, nbytes, fns, cls, imp = (int(x) for x in m_inv.groups())\\\\n    m_score = re.search(r"\\\\\\\\(\\\\\\\\(loc \\\\\\\\* (\\\\\\\\d+)\\\\\\\\) \\\\\\\\+ fns \\\\\\\\+ (\\\\\\\\d+)\\\\\\\\)", src)\\\\n    if not m_score:\\\\n        raise RuntimeError(f"MISSING_SCORE_FORMULA in {gs_path}")\\\\n    mult, offset = int(m_score.group(1)), int(m_score.group(2))\\\\n    return loc, nbytes, fns, cls, imp, mult, offset\\\\n\\\\n\\\\ndef compile_scalar8(src: Path, out_path: Path) -> None:\\\\n    res = subprocess.run(\\\\n        [\\\\n            "bash",\\\\n            str(COMPILER),\\\\n            str(src),\\\\n            str(out_path),\\\\n            "--ordinal", "-1",\\\\n            "--regions", "0",\\\\n            "--scalars", "8",\\\\n            "--scalar-result",\\\\n        ],\\\\n        capture_output=True,\\\\n        text=True,\\\\n        timeout=90,\\\\n    )\\\\n    if res.returncode != 0:\\\\n        raise RuntimeError(f"compile failed for {src.name}: {res.stdout}\\\\\\\\n{res.stderr}")\\\\n    os.chmod(out_path, 0o755)\\\\n\\\\n\\\\ndef check_zero_libc(elf: Path) -> tuple[int, int, int]:\\\\n    l_out = subprocess.run(["readelf", "-l", str(elf)], capture_output=True, text=True, check=True).stdout\\\\n    d_out = subprocess.run(["readelf", "-d", str(elf)], capture_output=True, text=True, check=True).stdout\\\\n    return l_out.count("INTERP"), l_out.count("DYNAMIC"), d_out.count("NEEDED")\\\\n\\\\n\\\\ndef run_scalar8(elf: Path, *args: int) -> int:\\\\n    padded = list(args) + [0] * (8 - len(args))\\\\n    payload = struct.pack("<8q", *padded[:8])\\\\n    res = subprocess.run(\\\\n        [str(elf)],\\\\n        input=payload,\\\\n        capture_output=True,\\\\n        env={"PATH": ""},\\\\n        timeout=10,\\\\n    )\\\\n    if res.returncode != 0:\\\\n        raise RuntimeError(f"unexpected rc={res.returncode} for {elf.name} args={args}")\\\\n    if len(res.stdout) != 8:\\\\n        raise RuntimeError(f"unexpected stdout len={len(res.stdout)} for {elf.name}")\\\\n    return struct.unpack("<q", res.stdout)[0]\\\\n\\\\n\\\\ndef main() -> None:\\\\n    tmp_files: list[Path] = []\\\\n    unique_shas: set[str] = set()\\\\n    passed_checks = 0\\\\n    try:\\\\n        for idx, (mjs_rel, gs_path) in enumerate(TARGETS):\\\\n            if not gs_path.is_file():\\\\n                raise RuntimeError(f"MISSING_GS: {gs_path}")\\\\n            loc, nbytes, fns, cls, imp, mult, offset = parse_policy_meta(gs_path)\\\\n            e1 = Path(f"/tmp/gs_t2w2_{idx}_1.elf")\\\\n            e2 = Path(f"/tmp/gs_t2w2_{idx}_2.elf")\\\\n            tmp_files.extend([e1, e2])\\\\n\\\\n            compile_scalar8(gs_path, e1)\\\\n            compile_scalar8(gs_path, e2)\\\\n            h1, h2 = sha256_file(e1), sha256_file(e2)\\\\n            if h1 != h2:\\\\n                raise RuntimeError(f"NON_DET for {gs_path.name}: {h1} != {h2}")\\\\n            i, d, n = check_zero_libc(e1)\\\\n            if (i, d, n) != (0, 0, 0):\\\\n                raise RuntimeError(f"NOT_ZERO_LIBC for {gs_path.name}: INTERP={i} DYN={d} NEEDED={n}")\\\\n\\\\n            assert run_scalar8(e1, 0, loc, nbytes, fns, cls, imp) == 0, f"{mjs_rel} exact fail"\\\\n            assert run_scalar8(e1, 0, loc + 1, nbytes, fns, cls, imp) == 101, f"{mjs_rel} loc tamper fail"\\\\n            assert run_scalar8(e1, 0, loc, nbytes + 1, fns, cls, imp) == 102, f"{mjs_rel} bytes tamper fail"\\\\n            want_score = (loc * mult) + fns + offset\\\\n            assert run_scalar8(e1, 1, loc, fns) == want_score, f"{mjs_rel} score fail"\\\\n            assert run_scalar8(e1, 99, 0, 0) == 201, f"{mjs_rel} unknown op fail"\\\\n\\\\n            unique_shas.add(h1)\\\\n            passed_checks += 5\\\\n            print(f"PASS: {gs_path.name} ({mjs_rel}) DET=true sha12={h1[:12]} INTERP=0 DYN_SEC=0 NEEDED=0 checks=5/5")\\\\n\\\\n        # Master gate for W2 closeout (11 modules)\\\\n        m1 = Path("/tmp/gs_t2w2_master_1.elf")\\\\n        m2 = Path("/tmp/gs_t2w2_master_2.elf")\\\\n        tmp_files.extend([m1, m2])\\\\n        compile_scalar8(MASTER_GATE, m1)\\\\n        compile_scalar8(MASTER_GATE, m2)\\\\n        mh1, mh2 = sha256_file(m1), sha256_file(m2)\\\\n        if mh1 != mh2:\\\\n            raise RuntimeError(f"NON_DET for {MASTER_GATE.name}: {mh1} != {mh2}")\\\\n        mi, md, mn = check_zero_libc(m1)\\\\n        if (mi, md, mn) != (0, 0, 0):\\\\n            raise RuntimeError(f"NOT_ZERO_LIBC for {MASTER_GATE.name}: INTERP={mi} DYN={md} NEEDED={mn}")\\\\n        assert run_scalar8(m1, 0, 11, 2047, 1, 1, 12, 1446) == 0, "master gate ok fail"\\\\n        assert run_scalar8(m1, 0, 10, 2047, 1, 1, 12, 1446) == 101, "master gate tamper fail"\\\\n        assert run_scalar8(m1, 1, 12, 0) == 1, "master gate summary fail"\\\\n        assert run_scalar8(m1, 99, 0) == 201, "master gate unknown op fail"\\\\n        unique_shas.add(mh1)\\\\n        passed_checks += 4\\\\n        print(f"PASS: {MASTER_GATE.name} DET=true sha12={mh1[:12]} INTERP=0 DYN_SEC=0 NEEDED=0 checks=4/4")\\\\n        print(f"PASS: src_tier2_wave2=15/15 UNIQUE_SHAS={len(unique_shas)}/16 TOTAL_CHECKS={passed_checks} OK")\\\\n    finally:\\\\n        for p in tmp_files:\\\\n            try:\\\\n                p.unlink(missing_ok=True)\\\\n            except OSError:\\\\n                pass\\\\n\\\\n\\\\nif __name__ == "__main__":\\\\n    main()\\\\n\\\', \\\'scripts/test-std-src-tier2-wave2.py\\\', \\\'exec\\\'), _ns)\\n    finally:\\n        _sys.argv = _old_argv\\n    raise SystemExit(0)\\n\\n# --- merged scripts/test-std-office-exact-contract.py (--selftest-office-exact) ---\\nif \\\'--selftest-office-exact\\\' in __import__(\\\'sys\\\').argv[1:]:\\n    import sys as _sys\\n    _old_argv = _sys.argv[:]\\n    _sys.argv = [_old_argv[0]] + [a for a in _old_argv[1:] if a != \\\'--selftest-office-exact\\\']\\n    _ns = {\\\'__name__\\\': \\\'__main__\\\', \\\'__file__\\\': \\\'scripts/test-std-integration-tier2.py\\\'}\\n    try:\\n        exec(compile(\\\'#!/usr/bin/env python3\\\\n"""Verify integration/e2e-contracts/office_exact_contract.gs (GS-MASTER-MATH-OFFICE-EXACT-MEMBERSHIP-DEPS).\\\\n\\\\nCompiles into /tmp/ with 2x deterministic SHA-256 check, verifies zero-libc,\\\\nruns all positive and real counterexample proofs under env -i PATH="",\\\\nand removes all temporary binaries in finally:. Zero .elf written to Git.\\\\n"""\\\\nfrom __future__ import annotations\\\\n\\\\nimport hashlib\\\\nimport os\\\\nimport re\\\\nimport struct\\\\nimport subprocess\\\\nfrom pathlib import Path\\\\n\\\\nROOT = Path(__file__).resolve().parent.parent\\\\nSRC_GS = ROOT / "integration" / "e2e-contracts" / "office_exact_contract.gs"\\\\nCOMPILER = ROOT / "scripts" / "gs-selfhost-compile.sh"\\\\nELF_A = Path("/tmp/gs_office_exact_contract_a.elf")\\\\nELF_B = Path("/tmp/gs_office_exact_contract_b.elf")\\\\n\\\\nMASK31 = 2147483647\\\\nFNV_PRIME = 16777619\\\\nDOMAIN_ROW = 1329939282\\\\nDOMAIN_CHAIN = 1329939267\\\\n\\\\n\\\\ndef sha256_file(p: Path) -> str:\\\\n    return hashlib.sha256(p.read_bytes()).hexdigest()\\\\n\\\\n\\\\ndef check_static_contract(src: str) -> tuple[int, int]:\\\\n    fns = re.findall(r"^\\\\\\\\s*fn\\\\\\\\s+([A-Za-z_][A-Za-z0-9_]*)\\\\\\\\s*\\\\\\\\(([^)]*)\\\\\\\\)", src, re.M)\\\\n    names = [n for n, _ in fns]\\\\n    if len(names) != len(set(names)):\\\\n        dups = sorted({n for n in names if names.count(n) > 1})\\\\n        raise RuntimeError(f"DUPLICATE_FN_NAMES: {dups}")\\\\n    max_args = 0\\\\n    for name, params in fns:\\\\n        argc = 0 if not params.strip() else len([p for p in params.split(",") if p.strip()])\\\\n        if argc > 6:\\\\n            raise RuntimeError(f"TOO_MANY_ARGS: {name} has {argc} > 6")\\\\n        max_args = max(max_args, argc)\\\\n\\\\n    # Check zero collision of non-main helper names across std/*.gs\\\\n    my_helpers = {n for n in names if n != "main"}\\\\n    for other in sorted((ROOT / "std").glob("*.gs")):\\\\n        if other == SRC_GS:\\\\n            continue\\\\n        other_fns = set(re.findall(r"^\\\\\\\\s*fn\\\\\\\\s+([A-Za-z_][A-Za-z0-9_]*)\\\\\\\\s*\\\\\\\\(", other.read_text(), re.M))\\\\n        coll = my_helpers & other_fns\\\\n        if coll:\\\\n            raise RuntimeError(f"STD_FN_COLLISION with {other.name}: {sorted(coll)}")\\\\n    return len(names), max_args\\\\n\\\\n\\\\ndef compile_gs(out_path: Path) -> None:\\\\n    res = subprocess.run(\\\\n        ["bash", str(COMPILER), str(SRC_GS), str(out_path), "--regions", "0", "--scalars", "6"],\\\\n        capture_output=True,\\\\n        text=True,\\\\n        timeout=60,\\\\n    )\\\\n    if res.returncode != 0:\\\\n        raise RuntimeError(f"compile failed: {res.stdout}\\\\\\\\n{res.stderr}")\\\\n    os.chmod(out_path, 0o755)\\\\n\\\\n\\\\ndef check_zero_libc(elf: Path) -> tuple[int, int, int]:\\\\n    l_out = subprocess.run(["readelf", "-l", str(elf)], capture_output=True, text=True).stdout\\\\n    d_out = subprocess.run(["readelf", "-d", str(elf)], capture_output=True, text=True).stdout\\\\n    return l_out.count("INTERP"), l_out.count("DYNAMIC"), d_out.count("NEEDED")\\\\n\\\\n\\\\ndef run_elf(op: int, a: int = 0, b: int = 0, c: int = 0, d: int = 0, e: int = 0) -> int:\\\\n    res = subprocess.run(\\\\n        [str(ELF_A)],\\\\n        input=struct.pack("<6q", op, a, b, c, d, e),\\\\n        capture_output=True,\\\\n        env={"PATH": ""},\\\\n        timeout=10,\\\\n    )\\\\n    if res.returncode != 0:\\\\n        raise RuntimeError(f"unexpected rc={res.returncode} for {(op, a, b, c, d, e)}")\\\\n    return struct.unpack("<q", res.stdout[:8])[0]\\\\n\\\\n\\\\ndef ref_row_tag(row_id: int, source_id: int, ccy: int, amount_minor: int) -> int:\\\\n    def mix(acc: int, val: int) -> int:\\\\n        return ((acc ^ val) * FNV_PRIME) & MASK31\\\\n\\\\n    h = DOMAIN_ROW\\\\n    for v in (row_id, source_id, ccy, amount_minor):\\\\n        h = mix(h, v)\\\\n    return 1 if h == 0 else h\\\\n\\\\n\\\\ndef ref_multiset(tags: list[int]) -> int:\\\\n    acc = 0\\\\n    for t in tags:\\\\n        s = (acc & MASK31) + (t & MASK31)\\\\n        acc = s - MASK31 if s >= MASK31 else s\\\\n    return acc\\\\n\\\\n\\\\ndef ref_chain(tags: list[int]) -> int:\\\\n    h = 0\\\\n    for t in tags:\\\\n        base = DOMAIN_CHAIN if h == 0 else h\\\\n        h = (((base * FNV_PRIME) & MASK31) ^ t) & MASK31\\\\n        if h == 0:\\\\n            h = 1\\\\n    return h\\\\n\\\\n\\\\ndef expect_eq(label: str, got: int, want: int) -> None:\\\\n    if got != want:\\\\n        raise AssertionError(f"FAIL {label}: got={got} want={want}")\\\\n\\\\n\\\\ndef main() -> None:\\\\n    checks = 0\\\\n    try:\\\\n        src = SRC_GS.read_text()\\\\n        fn_count, max_args = check_static_contract(src)\\\\n\\\\n        compile_gs(ELF_A)\\\\n        compile_gs(ELF_B)\\\\n        h1, h2 = sha256_file(ELF_A), sha256_file(ELF_B)\\\\n        if h1 != h2:\\\\n            raise RuntimeError(f"NON_DET_BUILD: {h1} != {h2}")\\\\n\\\\n        interp, dyn, needed = check_zero_libc(ELF_A)\\\\n        if (interp, dyn, needed) != (0, 0, 0):\\\\n            raise RuntimeError(f"NOT_ZERO_LIBC: INTERP={interp} DYN={dyn} NEEDED={needed}")\\\\n\\\\n        # --- 1. Row Membership & Source Identity (exact sum-preserving counterexamples) ---\\\\n        r1 = (101, 1001, 840, 50000)\\\\n        r2 = (102, 1002, 840, 50000)\\\\n        t1 = run_elf(0, *r1)\\\\n        t2 = run_elf(0, *r2)\\\\n        expect_eq("row_tag_r1_parity", t1, ref_row_tag(*r1))\\\\n        expect_eq("row_tag_r2_parity", t2, ref_row_tag(*r2))\\\\n        checks += 2\\\\n\\\\n        ms_orig = run_elf(1, run_elf(1, 0, t1), t2)\\\\n        expect_eq("multiset_orig_parity", ms_orig, ref_multiset([t1, t2]))\\\\n        ms_comm = run_elf(1, run_elf(1, 0, t2), t1)\\\\n        expect_eq("multiset_commutative", ms_comm, ms_orig)\\\\n        # Duplicate rows do NOT cancel out (unlike XOR)\\\\n        ms_dup = run_elf(1, run_elf(1, 0, t1), t1)\\\\n        assert ms_dup != 0 and ms_dup != ms_orig, f"duplicate cancellation: {ms_dup}"\\\\n        checks += 3\\\\n\\\\n        # Exact-match pass\\\\n        expect_eq("membership_ok", run_elf(4, 0, 2, 2, ms_orig, ms_orig), 0)\\\\n        # Sum mismatch (diff = 1)\\\\n        expect_eq("membership_sum_mismatch", run_elf(4, 1, 2, 2, ms_orig, ms_orig), 101)\\\\n        # Count mismatch (same sum diff=0)\\\\n        expect_eq("membership_count_mismatch", run_elf(4, 0, 2, 3, ms_orig, ms_orig), 102)\\\\n        checks += 3\\\\n\\\\n        # Counterexample A: Sum-preserving & count-preserving row substitution!\\\\n        # (101,1001,50000)+(102,1002,50000) = 100000 vs (101,1001,40000)+(103,1003,60000) = 100000\\\\n        s1 = (101, 1001, 840, 40000)\\\\n        s2 = (103, 1003, 840, 60000)\\\\n        assert (r1[3] + r2[3]) == (s1[3] + s2[3]) == 100000\\\\n        ms_sub = run_elf(1, run_elf(1, 0, run_elf(0, *s1)), run_elf(0, *s2))\\\\n        expect_eq("ce_sum_preserving_row_substitution", run_elf(4, 0, 2, 2, ms_orig, ms_sub), 103)\\\\n        checks += 1\\\\n\\\\n        # Counterexample B: Source identity swap (identical row_id, ccy, amount, sum, count)\\\\n        r2_bad_src = (102, 9999, 840, 50000)\\\\n        ms_src_swap = run_elf(1, run_elf(1, 0, t1), run_elf(0, *r2_bad_src))\\\\n        expect_eq("ce_source_identity_swap", run_elf(4, 0, 2, 2, ms_orig, ms_src_swap), 103)\\\\n        checks += 1\\\\n\\\\n        # Counterexample C: Silent row permutation (same sum, count, multiset; wrong order)\\\\n        ch_orig = run_elf(2, run_elf(2, 0, t1), t2)\\\\n        ch_swap = run_elf(2, run_elf(2, 0, t2), t1)\\\\n        expect_eq("chain_parity", ch_orig, ref_chain([t1, t2]))\\\\n        expect_eq("ordered_report_ok", run_elf(5, ms_orig, ms_orig, ch_orig, ch_orig), 0)\\\\n        expect_eq("ce_row_permutation", run_elf(5, ms_orig, ms_comm, ch_orig, ch_swap), 104)\\\\n        expect_eq("ordered_bad_tag", run_elf(5, 0, ms_orig, ch_orig, ch_orig), 105)\\\\n        checks += 4\\\\n\\\\n        # --- 2. Currency Discipline ---\\\\n        expect_eq("ccy_usd_usd_ok", run_elf(6, 840, 840, 12500, 7500), 0)\\\\n        expect_eq("ccy_rub_rub_ok", run_elf(6, 643, 643, 50000, -10000), 0)\\\\n        expect_eq("ce_ccy_mixed_usd_eur", run_elf(6, 840, 978, 10000, 10000), 202)\\\\n        expect_eq("ce_ccy_mixed_rub_cny", run_elf(6, 643, 156, 100, 200), 202)\\\\n        expect_eq("ce_ccy_invalid_code", run_elf(6, 999, 999, 100, 100), 201)\\\\n        expect_eq("ce_ccy_amount_overflow", run_elf(6, 840, 840, 999999999999, 1), 203)\\\\n        checks += 6\\\\n\\\\n        # --- 3. Action Ordering & Causal Dependencies ---\\\\n        for step in range(1, 6):\\\\n            expect_eq(f"order_step_{step}_to_{step+1}", run_elf(7, step, step + 1, step * 10, (step + 1) * 10), 0)\\\\n            checks += 1\\\\n        expect_eq("ce_order_skip_1_to_3", run_elf(7, 1, 3, 10, 20), 303)\\\\n        expect_eq("ce_order_backward_4_to_1", run_elf(7, 4, 1, 40, 50), 303)\\\\n        expect_eq("ce_order_dup_seq", run_elf(7, 1, 2, 10, 10), 302)\\\\n        expect_eq("ce_order_regress_seq", run_elf(7, 1, 2, 10, 9), 302)\\\\n        expect_eq("ce_order_invalid_step", run_elf(7, 0, 1, 1, 2), 301)\\\\n        expect_eq("dep_satisfied_ok", run_elf(8, 0b0111, 0b1111), 0)\\\\n        expect_eq("ce_dep_missing", run_elf(8, 0b0111, 0b0101), 304)\\\\n        checks += 7\\\\n\\\\n        # --- 4. Revision & Context Isolation ---\\\\n        expect_eq("rev_active_strict_ok", run_elf(9, 5, 5, 5, 5, 1), 0)\\\\n        expect_eq("rev_old_open_pinned_ok", run_elf(9, 5, 4, 4, 4, 0), 0)\\\\n        expect_eq("ce_rev_stale_strict", run_elf(9, 5, 4, 4, 4, 1), 402)\\\\n        expect_eq("ce_rev_ctx_leakage", run_elf(9, 5, 4, 5, 4, 0), 403)\\\\n        expect_eq("ce_rev_snap_leakage", run_elf(9, 5, 4, 4, 5, 0), 403)\\\\n        expect_eq("ce_rev_future_unactivated", run_elf(9, 5, 6, 6, 6, 0), 404)\\\\n        expect_eq("ce_rev_invalid_zero", run_elf(9, 5, 0, 0, 0, 1), 401)\\\\n        checks += 7\\\\n\\\\n        # --- 5. Two-Phase Atomic Commit Receipt ---\\\\n        expect_eq("commit_atomic_ok", run_elf(10, 5, 5, 5, 1, 1), 0)\\\\n        expect_eq("ce_commit_partial_stage", run_elf(10, 5, 4, 4, 1, 1), 502)\\\\n        expect_eq("ce_commit_partial_write", run_elf(10, 5, 5, 4, 1, 1), 503)\\\\n        expect_eq("ce_commit_no_fsync", run_elf(10, 5, 5, 5, 0, 1), 504)\\\\n        expect_eq("ce_commit_non_atomic_rename", run_elf(10, 5, 5, 5, 1, 0), 505)\\\\n        expect_eq("ce_commit_receipt_mismatch", run_elf(11, 5, 5, 1, 1, 0), 506)\\\\n        expect_eq("ce_commit_invalid_zero", run_elf(10, 0, 0, 0, 1, 1), 501)\\\\n        checks += 7\\\\n\\\\n        # --- 6. Unified Gate & Unknown Op ---\\\\n        expect_eq("gate_all_ok", run_elf(12, 0, 0, 0, 0, 0), 0)\\\\n        expect_eq("gate_fail_membership", run_elf(12, 103, 0, 0, 0, 0), 103)\\\\n        expect_eq("gate_fail_currency", run_elf(12, 0, 202, 0, 0, 0), 202)\\\\n        expect_eq("gate_fail_order", run_elf(12, 0, 0, 303, 0, 0), 303)\\\\n        expect_eq("gate_fail_rev", run_elf(12, 0, 0, 0, 403, 0), 403)\\\\n        expect_eq("gate_fail_commit", run_elf(12, 0, 0, 0, 0, 503), 503)\\\\n        expect_eq("unknown_op", run_elf(99, 0, 0, 0, 0, 0), 901)\\\\n        checks += 7\\\\n\\\\n        print(\\\\n            f"PASS std-office-exact-contract: fns={fn_count} max_args={max_args} "\\\\n            f"checks={checks}/{checks} det_sha256={h1[:16]} "\\\\n            f"zero_libc=0/0/0 elf_size={ELF_A.stat().st_size}"\\\\n        )\\\\n    finally:\\\\n        for p in (ELF_A, ELF_B):\\\\n            if p.exists():\\\\n                p.unlink()\\\\n\\\\n\\\\nif __name__ == "__main__":\\\\n    main()\\\\n\\\', \\\'scripts/test-std-office-exact-contract.py\\\', \\\'exec\\\'), _ns)\\n    finally:\\n        _sys.argv = _old_argv\\n    raise SystemExit(0)\\n\\nif __name__ == "__main__":\\n    main()\\n\', \'scripts/test-std-integration-tier2.py\', \'exec\'), _ns)\n    finally:\n        _sys.argv = _old_argv\n    raise SystemExit(0)\n\nif __name__ == "__main__":\n    main()\n', 'scripts/test-phase3-symbol-store.py', 'exec'), _ns)
    finally:
        _sys.argv = _old_argv
    raise SystemExit(0)

if __name__ == "__main__":
    sys.exit(main())
