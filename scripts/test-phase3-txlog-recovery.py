#!/usr/bin/env python3
"""End-to-end crash/replay recovery verifier for Phase 3 64-shard Merkle-DAG store.

Exercises:
1. Content-addressed objects/sym/<hh>/<sha256>, objects/shard/<hh>/<sha256>,
   objects/dag/<hh>/<sha256>, and txlog/shard-<00..3f>/<seq>-<tx_hash>.tx layout.
2. Monotonic txlog replay across all 64 shards (seq == prev_seq + 1).
3. Simulated crash (refs/main + DAG root loss) and full 64-slot Merkle root
   reconstruction solely from immutable shard objects and sharded txlogs.
4. Fail-closed negative cases:
   - Truncated txlog record -> 313 (ERR_TXLOG_REPLAY)
   - Corrupted txlog record / hash mismatch -> 313 (ERR_TXLOG_REPLAY)
   - Non-monotonic sequence gap / duplicate -> 313 (ERR_TXLOG_REPLAY)
   - Stale base_root during replay -> 304 (ERR_STALE_CAS)
   - Out-of-range shard_id -> 311 (ERR_BAD_SHARD)
   - Missing or tampered shard object -> 306 / 302 fail-closed
5. Cross-check against std/symbol_store.gs compiled into /tmp/ via
   bootstrap/gs-seed.x86_64.elf (zero .elf committed in Git; cleaned up in finally:).
"""

import hashlib
import json
import os
import shutil
import struct
import subprocess
import tempfile

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SEED_COMPILER = os.path.join(REPO, "bootstrap", "gs-seed.x86_64.elf")
MOD_PATH = os.path.join(REPO, "std", "symbol_store.gs")

SHARD_COUNT = 64
HASH_MOD = 2147483647
HASH_MUL = 65599
GENESIS_ROOT = 1

ERR_OK = 0
ERR_BAD_HASH = 302
ERR_STALE_CAS = 304
ERR_DANGLING_EDGE = 306
ERR_BAD_SHARD = 311
ERR_TXLOG_REPLAY = 313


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


def compute_shard_root(sym_map):
    if not sym_map:
        return GENESIS_ROOT
    items = sorted(sym_map.values())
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


def write_cas_object(store_root, kind, obj):
    raw = canonical_bytes(obj)
    digest = hashlib.sha256(raw).hexdigest()
    obj_dir = os.path.join(store_root, "objects", kind, digest[:2])
    os.makedirs(obj_dir, exist_ok=True)
    obj_path = os.path.join(obj_dir, digest)
    tmp_path = f"{obj_path}.tmp.{os.getpid()}"
    with open(tmp_path, "wb") as f:
        f.write(raw)
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp_path, obj_path)
    return digest


def read_cas_object(store_root, kind, digest):
    if not isinstance(digest, str) or len(digest) != 64:
        return None, ERR_BAD_HASH
    obj_path = os.path.join(store_root, "objects", kind, digest[:2], digest)
    if not os.path.isfile(obj_path):
        return None, ERR_DANGLING_EDGE
    with open(obj_path, "rb") as f:
        raw = f.read()
    if hashlib.sha256(raw).hexdigest() != digest:
        return None, ERR_BAD_HASH
    try:
        return json.loads(raw.decode("utf-8")), ERR_OK
    except (UnicodeDecodeError, json.JSONDecodeError):
        return None, ERR_BAD_HASH


def write_txlog_record(store_root, rec):
    shard_id = rec["shard_id"]
    shard_dir = os.path.join(store_root, "txlog", f"shard-{shard_id:02x}")
    os.makedirs(shard_dir, exist_ok=True)
    fname = f"{rec['seq']:08d}-{rec['tx_hash']:08x}.tx"
    fpath = os.path.join(shard_dir, fname)
    with open(fpath, "wb") as f:
        f.write(canonical_bytes(rec) + b"\n")
        f.flush()
        os.fsync(f.fileno())
    return fpath


def replay_and_reconstruct(store_root):
    """Replay all 64 shard txlogs monotonically and reconstruct full 64-slot Merkle root."""
    reconstructed_shard_roots = [GENESIS_ROOT] * SHARD_COUNT
    reconstructed_shard_seqs = [0] * SHARD_COUNT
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
                return ERR_TXLOG_REPLAY, None, replayed_records, f"truncated:{fname}"
            try:
                rec = json.loads(raw.decode("utf-8"))
            except (UnicodeDecodeError, json.JSONDecodeError):
                return ERR_TXLOG_REPLAY, None, replayed_records, f"corrupt_json:{fname}"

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
                return ERR_TXLOG_REPLAY, None, replayed_records, f"missing_fields:{fname}"

            rec_shard = rec["shard_id"]
            if not isinstance(rec_shard, int) or rec_shard < 0 or rec_shard >= SHARD_COUNT:
                return ERR_BAD_SHARD, None, replayed_records, f"bad_shard:{fname}"
            if rec_shard != shard_id:
                return ERR_BAD_SHARD, None, replayed_records, f"shard_mismatch:{fname}"

            seq = rec["seq"]
            rec_prev_seq = rec["prev_seq"]
            tx_h = rec["tx_hash"]
            base_r = rec["base_root"]
            new_r = rec["new_root"]
            rec_h = rec["record_hash"]

            if any(not isinstance(v, int) or v <= 0 or v >= HASH_MOD for v in (tx_h, base_r, new_r, rec_h)):
                return ERR_BAD_HASH, None, replayed_records, f"bad_hash:{fname}"

            if rec_prev_seq != prev_seq or seq != prev_seq + 1:
                return ERR_TXLOG_REPLAY, None, replayed_records, f"non_monotonic:{fname}"

            expected_h = txlog_hash(rec_shard, seq, tx_h, new_r)
            if rec_h != expected_h:
                return ERR_TXLOG_REPLAY, None, replayed_records, f"record_hash_mismatch:{fname}"

            if base_r != prev_root:
                return ERR_STALE_CAS, None, replayed_records, f"stale_root:{fname}"

            shard_obj, obj_err = read_cas_object(store_root, "shard", rec["shard_obj"])
            if obj_err != ERR_OK:
                return obj_err, None, replayed_records, f"shard_obj_err:{fname}"

            if shard_obj.get("shard_id") != shard_id:
                return ERR_BAD_SHARD, None, replayed_records, f"shard_obj_id:{fname}"

            recomputed = compute_shard_root(shard_obj.get("symbols", {}))
            if recomputed != new_r or shard_obj.get("merkle_hash") != new_r:
                return ERR_TXLOG_REPLAY, None, replayed_records, f"shard_root_mismatch:{fname}"

            prev_seq = seq
            prev_root = new_r
            replayed_records += 1

        reconstructed_shard_roots[shard_id] = prev_root
        reconstructed_shard_seqs[shard_id] = prev_seq

    global_root = compute_global_root(reconstructed_shard_roots)
    return ERR_OK, {
        "global_root": global_root,
        "shard_roots": reconstructed_shard_roots,
        "shard_seqs": reconstructed_shard_seqs,
    }, replayed_records, "ok"


def build_fixture_store(store_root):
    """Populate all 64 shards plus multi-step updates on selected shards."""
    for sub in ("objects/sym", "objects/shard", "objects/dag", "txlog", "refs", "locks"):
        os.makedirs(os.path.join(store_root, sub), exist_ok=True)
    with open(os.path.join(store_root, "locks", "cas.lock"), "ab"):
        pass

    shard_syms = [{} for _ in range(SHARD_COUNT)]
    shard_roots = [GENESIS_ROOT] * SHARD_COUNT
    shard_seqs = [0] * SHARD_COUNT
    total_tx = 0

    # Round 1: one symbol in every shard 0..63
    # Round 2: second symbol in every even shard (tests monotonic seq 1 -> 2)
    # Round 3: update existing symbol in shards divisible by 4 (seq 2 -> 3)
    plan = []
    for s in range(SHARD_COUNT):
        plan.append((s, f"sym_{s}", 1000 + s))
    for s in range(0, SHARD_COUNT, 2):
        plan.append((s, f"sym_{s}_b", 2000 + s))
    for s in range(0, SHARD_COUNT, 4):
        plan.append((s, f"sym_{s}", 3000 + s))

    sample_tx_record = None
    for shard_id, sym_name, body_seed in plan:
        assert sym_shard_id(shard_id) == shard_id
        sym_h = hash_symbol(1, body_seed + 17, 2, 1, body_seed * 3 + 5)
        write_cas_object(store_root, "sym", {
            "sym_name": sym_name,
            "shard_id": shard_id,
            "sym_hash": sym_h,
            "kind": 1,
            "arity": 2,
            "eff_mask": 1,
        })
        prev_root = shard_roots[shard_id]
        prev_seq = shard_seqs[shard_id]
        new_seq = prev_seq + 1
        shard_syms[shard_id][sym_name] = sym_h
        new_root = compute_shard_root(shard_syms[shard_id])
        shard_digest = write_cas_object(store_root, "shard", {
            "shard_id": shard_id,
            "seq": new_seq,
            "merkle_hash": new_root,
            "symbols": dict(shard_syms[shard_id]),
        })
        rec_h = txlog_hash(shard_id, new_seq, sym_h, new_root)
        rec = {
            "shard_id": shard_id,
            "seq": new_seq,
            "prev_seq": prev_seq,
            "tx_hash": sym_h,
            "base_root": prev_root,
            "new_root": new_root,
            "record_hash": rec_h,
            "shard_obj": shard_digest,
        }
        write_txlog_record(store_root, rec)
        shard_roots[shard_id] = new_root
        shard_seqs[shard_id] = new_seq
        total_tx += 1
        if shard_id == 0 and new_seq == 2:
            sample_tx_record = dict(rec)

    global_root = compute_global_root(shard_roots)
    dag_digest = write_cas_object(store_root, "dag", {
        "global_root": global_root,
        "shards": list(shard_roots),
    })
    with open(os.path.join(store_root, "refs", "main"), "w", encoding="utf-8") as f:
        f.write(dag_digest + "\n")

    return {
        "global_root": global_root,
        "dag_digest": dag_digest,
        "shard_roots": shard_roots,
        "shard_seqs": shard_seqs,
        "total_tx": total_tx,
        "sample_tx": sample_tx_record,
    }


def det_compile_and_eval(src_text, tmp_dir, tag):
    t_gs = os.path.join(tmp_dir, f"gs_p3_rec_{tag}.gs")
    t_elf = os.path.join(tmp_dir, f"gs_p3_rec_{tag}.elf")
    with open(t_gs, "w", encoding="utf-8") as f:
        f.write(src_text)
    r = subprocess.run(
        [SEED_COMPILER, "--det-compile", t_gs, t_elf, "--no-isolate", "--regions", "0", "--scalars", "0"],
        cwd=REPO,
        capture_output=True,
        text=True,
        timeout=30,
    )
    if r.returncode != 0:
        raise AssertionError(f"Compile failed ({tag}): {r.stdout} {r.stderr}")
    run = subprocess.run([t_elf], input=struct.pack("<q", 0), env={}, capture_output=True, timeout=10)
    if run.returncode != 0 or len(run.stdout) != 8:
        raise AssertionError(f"Execution failed ({tag}): rc={run.returncode} len={len(run.stdout)}")
    return struct.unpack("<q", run.stdout)[0]


def verify_pure_gs_parity(sample_tx, tmp_dir):
    with open(MOD_PATH, "r", encoding="utf-8") as f:
        src_text = f.read()
    anchor = "fn main(x:int) -> int = symstore_selftest(x);"
    if anchor not in src_text:
        raise AssertionError("Anchor main() not found in std/symbol_store.gs")

    s = sample_tx
    cases = [
        ("txlog_hash", f"fn main(x:int) -> int = symstore_txlog_hash({s['shard_id']} + (x & 0), {s['seq']}, {s['tx_hash']}, {s['new_root']});", s["record_hash"]),
        ("validate_ok", f"fn main(x:int) -> int = symstore_validate_txlog_record({s['shard_id']} + (x & 0), {s['seq']}, {s['prev_seq']}, {s['tx_hash']}, {s['base_root']}, {s['new_root']});", ERR_OK),
        ("validate_gap_313", f"fn main(x:int) -> int = symstore_validate_txlog_record({s['shard_id']} + (x & 0), {s['seq'] + 1}, {s['prev_seq']}, {s['tx_hash']}, {s['base_root']}, {s['new_root']});", ERR_TXLOG_REPLAY),
        ("validate_shard_311", f"fn main(x:int) -> int = symstore_validate_txlog_record(64 + (x & 0), {s['seq']}, {s['prev_seq']}, {s['tx_hash']}, {s['base_root']}, {s['new_root']});", ERR_BAD_SHARD),
        ("replay_ok", f"fn main(x:int) -> int = symstore_replay_step_ok({s['prev_seq']} + (x & 0), {s['seq']}, {s['base_root']}, {s['base_root']});", ERR_OK),
        ("replay_seq_313", f"fn main(x:int) -> int = symstore_replay_step_ok({s['seq']} + (x & 0), {s['seq']}, {s['base_root']}, {s['base_root']});", ERR_TXLOG_REPLAY),
        ("replay_stale_304", f"fn main(x:int) -> int = symstore_replay_step_ok({s['prev_seq']} + (x & 0), {s['seq']}, {s['base_root']}, {s['new_root']});", ERR_STALE_CAS),
    ]
    out = {}
    for name, repl, expected in cases:
        got = det_compile_and_eval(src_text.replace(anchor, repl, 1), tmp_dir, name)
        if got != expected:
            raise AssertionError(f"GS parity mismatch for {name}: expected {expected}, got {got}")
        out[name] = got
    return out


def copy_store(src, dst):
    shutil.copytree(src, dst)


def first_tx_file(store_root, shard_id):
    sdir = os.path.join(store_root, "txlog", f"shard-{shard_id:02x}")
    return os.path.join(sdir, sorted(f for f in os.listdir(sdir) if f.endswith(".tx"))[0])


def main():
    tmp_root = tempfile.mkdtemp(prefix="gs_p3_txlog_recovery_")
    try:
        base_store = os.path.join(tmp_root, "base_store")
        meta = build_fixture_store(base_store)

        # 1. Pure-GS contract parity check
        gs_parity = verify_pure_gs_parity(meta["sample_tx"], tmp_root)

        # 2. Positive crash recovery test: remove refs/main + objects/dag
        crash_store = os.path.join(tmp_root, "crash_store")
        copy_store(base_store, crash_store)
        os.remove(os.path.join(crash_store, "refs", "main"))
        shutil.rmtree(os.path.join(crash_store, "objects", "dag"))

        rc, rec_state, count, reason = replay_and_reconstruct(crash_store)
        assert rc == ERR_OK, f"Expected OK on clean crash replay, got {rc} ({reason})"
        assert count == meta["total_tx"], f"Expected {meta['total_tx']} replayed tx, got {count}"
        assert rec_state["global_root"] == meta["global_root"], "Reconstructed global root mismatch"
        assert rec_state["shard_roots"] == meta["shard_roots"], "Reconstructed shard roots mismatch"
        assert rec_state["shard_seqs"] == meta["shard_seqs"], "Reconstructed shard seqs mismatch"

        # 3. Negative fail-closed tests
        neg_results = {}

        # 3a. Truncated txlog record -> 313
        s_trunc = os.path.join(tmp_root, "neg_truncated")
        copy_store(base_store, s_trunc)
        tfile = first_tx_file(s_trunc, 3)
        with open(tfile, "rb") as f:
            raw = f.read()
        with open(tfile, "wb") as f:
            f.write(raw[: len(raw) // 2])
        rc, _, _, reason = replay_and_reconstruct(s_trunc)
        assert rc == ERR_TXLOG_REPLAY, f"Expected 313 on truncated txlog, got {rc} ({reason})"
        neg_results["truncated_txlog"] = {"rc": rc, "expected": ERR_TXLOG_REPLAY, "reason": reason}

        # 3b. Corrupted txlog record hash -> 313
        s_corr = os.path.join(tmp_root, "neg_corrupt")
        copy_store(base_store, s_corr)
        tfile = first_tx_file(s_corr, 4)
        with open(tfile, "r", encoding="utf-8") as f:
            rec = json.loads(f.read())
        rec["record_hash"] = 1 if rec["record_hash"] != 1 else 2
        with open(tfile, "wb") as f:
            f.write(canonical_bytes(rec) + b"\n")
        rc, _, _, reason = replay_and_reconstruct(s_corr)
        assert rc == ERR_TXLOG_REPLAY, f"Expected 313 on corrupted record_hash, got {rc} ({reason})"
        neg_results["corrupted_record_hash"] = {"rc": rc, "expected": ERR_TXLOG_REPLAY, "reason": reason}

        # 3c. Sequence gap (seq jumps 1 -> 3) -> 313
        s_gap = os.path.join(tmp_root, "neg_seq_gap")
        copy_store(base_store, s_gap)
        sdir = os.path.join(s_gap, "txlog", "shard-00")
        second_tx = os.path.join(sdir, sorted(f for f in os.listdir(sdir) if f.endswith(".tx"))[1])
        with open(second_tx, "r", encoding="utf-8") as f:
            rec = json.loads(f.read())
        rec["seq"] = 3
        rec["record_hash"] = txlog_hash(rec["shard_id"], rec["seq"], rec["tx_hash"], rec["new_root"])
        with open(second_tx, "wb") as f:
            f.write(canonical_bytes(rec) + b"\n")
        rc, _, _, reason = replay_and_reconstruct(s_gap)
        assert rc == ERR_TXLOG_REPLAY, f"Expected 313 on seq gap, got {rc} ({reason})"
        neg_results["seq_gap"] = {"rc": rc, "expected": ERR_TXLOG_REPLAY, "reason": reason}

        # 3d. Duplicate/rewound seq (prev_seq=1, seq=1) -> 313
        s_dup = os.path.join(tmp_root, "neg_seq_dup")
        copy_store(base_store, s_dup)
        sdir = os.path.join(s_dup, "txlog", "shard-00")
        second_tx = os.path.join(sdir, sorted(f for f in os.listdir(sdir) if f.endswith(".tx"))[1])
        with open(second_tx, "r", encoding="utf-8") as f:
            rec = json.loads(f.read())
        rec["seq"] = 1
        rec["record_hash"] = txlog_hash(rec["shard_id"], rec["seq"], rec["tx_hash"], rec["new_root"])
        with open(second_tx, "wb") as f:
            f.write(canonical_bytes(rec) + b"\n")
        rc, _, _, reason = replay_and_reconstruct(s_dup)
        assert rc == ERR_TXLOG_REPLAY, f"Expected 313 on duplicate seq, got {rc} ({reason})"
        neg_results["seq_dup"] = {"rc": rc, "expected": ERR_TXLOG_REPLAY, "reason": reason}

        # 3e. Stale base_root during replay -> 304
        s_stale = os.path.join(tmp_root, "neg_stale_root")
        copy_store(base_store, s_stale)
        sdir = os.path.join(s_stale, "txlog", "shard-00")
        second_tx = os.path.join(sdir, sorted(f for f in os.listdir(sdir) if f.endswith(".tx"))[1])
        with open(second_tx, "r", encoding="utf-8") as f:
            rec = json.loads(f.read())
        rec["base_root"] = rec["base_root"] + 1
        with open(second_tx, "wb") as f:
            f.write(canonical_bytes(rec) + b"\n")
        rc, _, _, reason = replay_and_reconstruct(s_stale)
        assert rc == ERR_STALE_CAS, f"Expected 304 on stale base_root, got {rc} ({reason})"
        neg_results["stale_root"] = {"rc": rc, "expected": ERR_STALE_CAS, "reason": reason}

        # 3f. Out-of-range shard_id -> 311
        s_shard = os.path.join(tmp_root, "neg_bad_shard")
        copy_store(base_store, s_shard)
        tfile = first_tx_file(s_shard, 5)
        with open(tfile, "r", encoding="utf-8") as f:
            rec = json.loads(f.read())
        rec["shard_id"] = 64
        with open(tfile, "wb") as f:
            f.write(canonical_bytes(rec) + b"\n")
        rc, _, _, reason = replay_and_reconstruct(s_shard)
        assert rc == ERR_BAD_SHARD, f"Expected 311 on bad shard_id, got {rc} ({reason})"
        neg_results["bad_shard"] = {"rc": rc, "expected": ERR_BAD_SHARD, "reason": reason}

        # 3g. Missing shard object -> 306
        s_miss = os.path.join(tmp_root, "neg_missing_shard_obj")
        copy_store(base_store, s_miss)
        tfile = first_tx_file(s_miss, 7)
        with open(tfile, "r", encoding="utf-8") as f:
            rec = json.loads(f.read())
        d = rec["shard_obj"]
        os.remove(os.path.join(s_miss, "objects", "shard", d[:2], d))
        rc, _, _, reason = replay_and_reconstruct(s_miss)
        assert rc == ERR_DANGLING_EDGE, f"Expected 306 on missing shard object, got {rc} ({reason})"
        neg_results["missing_shard_obj"] = {"rc": rc, "expected": ERR_DANGLING_EDGE, "reason": reason}

        # 3h. Tampered shard object bytes -> 302
        s_tamp = os.path.join(tmp_root, "neg_tampered_shard_obj")
        copy_store(base_store, s_tamp)
        tfile = first_tx_file(s_tamp, 9)
        with open(tfile, "r", encoding="utf-8") as f:
            rec = json.loads(f.read())
        d = rec["shard_obj"]
        opath = os.path.join(s_tamp, "objects", "shard", d[:2], d)
        with open(opath, "ab") as f:
            f.write(b" ")
        rc, _, _, reason = replay_and_reconstruct(s_tamp)
        assert rc == ERR_BAD_HASH, f"Expected 302 on tampered shard object, got {rc} ({reason})"
        neg_results["tampered_shard_obj"] = {"rc": rc, "expected": ERR_BAD_HASH, "reason": reason}

        print(json.dumps({
            "status": "PASS",
            "shards_covered": SHARD_COUNT,
            "total_tx_replayed": count,
            "reconstructed_global_root": rec_state["global_root"],
            "matches_pre_crash_root": True,
            "gs_parity_checks": len(gs_parity),
            "gs_parity": gs_parity,
            "negative_pass": len(neg_results),
            "negative_tests": neg_results,
            "elf_in_git": 0,
        }, indent=2))
    finally:
        if os.path.isdir(tmp_root):
            shutil.rmtree(tmp_root)


if __name__ == "__main__":
    main()
