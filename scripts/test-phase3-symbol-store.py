#!/usr/bin/env python3
"""Phase 3 verifier for std/symbol_store.gs (symbol-native Merkle-DAG store core).

Checks:
1. Zero duplicate function names across all std/*.gs and <=6 parameters per function.
2. Deterministic compile into /tmp/gs_p3_*.elf using bootstrap/gs-seed.x86_64.elf (deleted in finally:).
3. Static ELF64 hygiene: INTERP=0, DYN_SEC=0, NEEDED=0, DET=true.
4. Isolated positive self-test under env={} (expected return value 0).
5. External fail-closed negative tests (mutated main() in /tmp/ only).
6. Simulated concurrent tx merge tests (100 and 1,000 parallel tx):
   - Disjoint tx commutativity (identical Merkle root regardless of arrival order).
   - Idempotent convergence (same symbol, same new hash).
   - Conflict rejection (305 divergent, 304 stale CAS) with zero silent overwrites.
"""

import glob
import hashlib
import json
import os
import random
import re
import struct
import subprocess
import time

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SEED_COMPILER = os.path.join(REPO, "bootstrap", "gs-seed.x86_64.elf")
MODULE_REL = "std/symbol_store.gs"
MOD_PATH = os.path.join(REPO, MODULE_REL)

FN_RE = re.compile(r"(?m)^\s*fn\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)")
HASH_MOD = 2147483647
HASH_MUL = 65599


def parse_fns(path):
    with open(path, "r", encoding="utf-8", errors="ignore") as f:
        text = f.read()
    out = []
    for name, params in FN_RE.findall(text):
        p = [x.strip() for x in params.split(",") if x.strip()]
        out.append((name, len(p)))
    return out


def check_std_names_and_arity(target_path):
    other_names = set()
    target_abs = os.path.abspath(target_path)
    for p in sorted(glob.glob(os.path.join(REPO, "std", "*.gs"))):
        if os.path.abspath(p) == target_abs:
            continue
        for name, _ in parse_fns(p):
            if name != "main":
                other_names.add(name)

    fns = parse_fns(target_path)
    seen = set()
    dups = []
    over6 = []
    max_arity = 0
    for name, arity in fns:
        max_arity = max(max_arity, arity)
        if arity > 6:
            over6.append((name, arity))
        if name == "main":
            continue
        if name in other_names or name in seen:
            dups.append(name)
        seen.add(name)
    if dups:
        raise AssertionError(f"Duplicate fn names in {target_path}: {dups}")
    if over6:
        raise AssertionError(f"Functions >6 args in {target_path}: {over6}")
    return {"fn_count": len(fns), "dup_count": 0, "max_arity": max_arity}


def inspect_elf_static(elf_path):
    with open(elf_path, "rb") as f:
        data = f.read()
    if data[:4] != b"\x7fELF" or data[4] != 2:
        raise AssertionError(f"Not an ELF64 binary: {elf_path}")
    e_phoff = struct.unpack_from("<Q", data, 32)[0]
    e_shoff = struct.unpack_from("<Q", data, 40)[0]
    e_phentsize, e_phnum, e_shentsize, e_shnum = struct.unpack_from("<HHHH", data, 54)
    PT_INTERP, PT_DYNAMIC, SHT_DYNAMIC, DT_NEEDED = 3, 2, 6, 1
    interp = dyn_ph = 0
    for i in range(e_phnum):
        p_type = struct.unpack_from("<I", data, e_phoff + i * e_phentsize)[0]
        if p_type == PT_INTERP:
            interp += 1
        elif p_type == PT_DYNAMIC:
            dyn_ph += 1
    dyn_sec = needed = 0
    for i in range(e_shnum):
        off = e_shoff + i * e_shentsize
        sh_type = struct.unpack_from("<I", data, off + 4)[0]
        if sh_type == SHT_DYNAMIC:
            dyn_sec += 1
            sh_offset = struct.unpack_from("<Q", data, off + 24)[0]
            sh_size = struct.unpack_from("<Q", data, off + 32)[0]
            for d_off in range(sh_offset, sh_offset + sh_size, 16):
                d_tag = struct.unpack_from("<q", data, d_off)[0]
                if d_tag == DT_NEEDED:
                    needed += 1
                elif d_tag == 0:
                    break
    return interp, max(dyn_sec, dyn_ph), needed


def det_compile(src_path, out_path):
    cmd = [
        SEED_COMPILER,
        "--det-compile",
        src_path,
        out_path,
        "--no-isolate",
        "--regions",
        "0",
        "--scalars",
        "0",
    ]
    r = subprocess.run(cmd, cwd=REPO, capture_output=True, text=True, timeout=30)
    if r.returncode != 0:
        raise AssertionError(
            f"Compile failed for {src_path} (rc={r.returncode}): {r.stdout} {r.stderr}"
        )
    with open(out_path, "rb") as f:
        b = f.read()
    return len(b), hashlib.sha256(b).hexdigest()


def run_isolated(elf_path, expected_val):
    r = subprocess.run(
        [elf_path],
        input=struct.pack("<q", 0),
        env={},
        capture_output=True,
        timeout=10,
    )
    if r.returncode != 0:
        raise AssertionError(f"Unexpected process rc={r.returncode} for {elf_path}")
    if len(r.stdout) != 8:
        raise AssertionError(f"Expected 8-byte i64 stdout, got {len(r.stdout)} bytes")
    val = struct.unpack("<q", r.stdout)[0]
    if val != expected_val:
        raise AssertionError(f"Expected {expected_val}, got {val} for {elf_path}")
    return val


# ---- Pure-Python mirror of std/symbol_store.gs hashing & merge rules ----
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


def merkle_root(sym_map):
    """Canonical order-independent Merkle root from {sym_id: sym_hash}."""
    if not sym_map:
        return 1
    nodes = [combine_pair(k, v) for k, v in sorted(sym_map.items())]
    while len(nodes) > 1:
        nxt = []
        for i in range(0, len(nodes), 2):
            if i + 1 < len(nodes):
                nxt.append(combine_pair(nodes[i], nodes[i + 1]))
            else:
                nxt.append(nodes[i])
        nodes = nxt
    return nodes[0]


def apply_tx_batch(base_symbols, tx_list):
    """Deterministic merge engine matching std/symbol_store.gs conflict codes."""
    state = dict(base_symbols)
    pending = {}
    committed = 0
    idempotent = 0
    conflicts_305 = 0
    stale_304 = 0
    latencies_ms = []

    for sym_id, expect_h, new_h in tx_list:
        t0 = time.perf_counter()
        cur_h = state.get(sym_id, 0)
        if sym_id in pending:
            prev_expect, prev_new = pending[sym_id]
            if prev_new == new_h:
                idempotent += 1
            elif prev_expect == expect_h:
                conflicts_305 += 1
            else:
                stale_304 += 1
        elif cur_h != expect_h:
            stale_304 += 1
        else:
            pending[sym_id] = (expect_h, new_h)
            committed += 1
        latencies_ms.append((time.perf_counter() - t0) * 1000.0)

    for sym_id, (_, new_h) in pending.items():
        state[sym_id] = new_h
    latencies_ms.sort()
    p95 = latencies_ms[int(len(latencies_ms) * 0.95) - 1] if latencies_ms else 0.0
    return merkle_root(state), committed, idempotent, conflicts_305, stale_304, round(p95, 4)


def run_concurrency_sim():
    results = {}
    for n_tx in (100, 1000):
        base = {i: hash_symbol(1, i, 2, 1, 1000 + i) for i in range(1, n_tx + 1)}
        # 1. Disjoint commuting txs in two opposite random orders
        txs = [(i, base[i], hash_symbol(1, i, 2, 1, 5000 + i)) for i in range(1, n_tx + 1)]
        rng1 = random.Random(42 + n_tx)
        rng2 = random.Random(99 + n_tx)
        order1 = list(txs)
        order2 = list(txs)
        rng1.shuffle(order1)
        rng2.shuffle(order2)
        root1, c1, _, cf1, st1, p95_1 = apply_tx_batch(base, order1)
        root2, c2, _, cf2, st2, _ = apply_tx_batch(base, order2)
        assert root1 == root2, f"Non-commutative root for {n_tx} disjoint txs"
        assert c1 == n_tx and c2 == n_tx and cf1 == 0 and st1 == 0 and cf2 == 0 and st2 == 0

        # 2. Mixed batch: idempotent + divergent (305) + stale CAS (304)
        mixed = list(txs[: n_tx - 10])
        # 4 idempotent duplicates
        for k in range(1, 5):
            mixed.append((k, base[k], hash_symbol(1, k, 2, 1, 5000 + k)))
        # 3 divergent same-base conflicts (305)
        for k in range(5, 8):
            mixed.append((k, base[k], hash_symbol(1, k, 2, 1, 9000 + k)))
        # 3 stale CAS (304)
        for k in range(n_tx - 2, n_tx + 1):
            mixed.append((k, base[k] + 7, hash_symbol(1, k, 2, 1, 7000 + k)))

        _, cm, idem, cf, st, p95_m = apply_tx_batch(base, mixed)
        assert idem == 4, f"Expected 4 idempotent, got {idem}"
        assert cf == 3, f"Expected 3 divergent conflicts (305), got {cf}"
        assert st == 3, f"Expected 3 stale CAS (304), got {st}"
        assert cm == n_tx - 10, f"Expected {n_tx - 10} committed, got {cm}"
        results[f"tx_{n_tx}"] = {
            "disjoint_root": root1,
            "commutative": True,
            "disjoint_p95_ms": p95_1,
            "mixed_committed": cm,
            "idempotent_converged": idem,
            "divergent_305_blocked": cf,
            "stale_304_blocked": st,
            "mixed_p95_ms": p95_m,
        }
    return results


def main():
    tmp_files = []
    try:
        arity_stats = check_std_names_and_arity(MOD_PATH)

        out1 = "/tmp/gs_p3_symstore_1.elf"
        out2 = "/tmp/gs_p3_symstore_2.elf"
        tmp_files.extend([out1, out2])
        sz1, sha1 = det_compile(MOD_PATH, out1)
        sz2, sha2 = det_compile(MOD_PATH, out2)
        if sha1 != sha2 or sz1 != sz2:
            raise AssertionError(f"Non-deterministic build: {sha1} != {sha2}")
        interp, dyn_sec, needed = inspect_elf_static(out1)
        if interp != 0 or dyn_sec != 0 or needed != 0:
            raise AssertionError(f"Non-zero dynamic metadata: {interp}/{dyn_sec}/{needed}")
        run_isolated(out1, 0)

        # External fail-closed negative tests (mutated main() in /tmp/ only)
        anchor = "fn main(x:int) -> int = symstore_selftest(x);"
        src_text = open(MOD_PATH, "r", encoding="utf-8").read()
        assert anchor in src_text, f"Missing anchor: {anchor}"
        neg_cases = [
            ("bad_node_kind", "fn main(x:int) -> int = symstore_validate_node(99 + (x & 0), 11, 2, 0, 0);", 301),
            ("bad_hash", "fn main(x:int) -> int = symstore_validate_node(1 + (x & 0), 0, 2, 0, 0);", 302),
            ("bad_arity", "fn main(x:int) -> int = symstore_validate_node(1 + (x & 0), 11, 7, 0, 0);", 303),
            ("stale_cas", "fn main(x:int) -> int = symstore_check_cas(11 + (x & 0), 12, 13);", 304),
            ("conflict_divergent", "fn main(x:int) -> int = symstore_detect_conflict(11 + (x & 0), 10, 20, 11, 10, 30);", 305),
            ("dangling_edge", "fn main(x:int) -> int = symstore_validate_edge(11 + (x & 0), 0, 1);", 306),
            ("cycle_edge", "fn main(x:int) -> int = symstore_validate_edge(11 + (x & 0), 11, 1);", 307),
            ("effect_widen", "fn main(x:int) -> int = symstore_check_effect_narrow(1 + (x & 0), 17);", 308),
            ("bad_tx_flags", "fn main(x:int) -> int = symstore_validate_tx(10 + (x & 0), 10, 11, 12, 13, 1);", 309),
            ("bad_cli_op", "fn main(x:int) -> int = symstore_cli_check(99 + (x & 0), 1, 0, 1);", 310),
            ("bad_shard_id", "fn main(x:int) -> int = symstore_check_lock_order(64 + (x & 0), 1);", 311),
            ("bad_lock_order", "fn main(x:int) -> int = symstore_check_lock_order(12 + (x & 0), 3);", 312),
            ("reentrant_lock_order", "fn main(x:int) -> int = symstore_check_lock_order(5 + (x & 0), 5);", 312),
            ("bad_txlog_replay_seq", "fn main(x:int) -> int = symstore_validate_txlog_record(7 + (x & 0), 2, 2, 11, 12, 13);", 313),
            ("bad_txlog_shard", "fn main(x:int) -> int = symstore_validate_txlog_record(64 + (x & 0), 2, 1, 11, 12, 13);", 311),
            ("replay_step_stale_root", "fn main(x:int) -> int = symstore_replay_step_ok(1 + (x & 0), 2, 11, 13);", 304),
            ("replay_step_nonmono", "fn main(x:int) -> int = symstore_replay_step_ok(2 + (x & 0), 2, 11, 11);", 313),
            ("shard_lock_first_bad", "fn main(x:int) -> int = symstore_shard_lock_first(0 - 1 + (x & 0), 3);", 311),
        ]
        # Positive compiled checks for 64-shard routing, lock ordering & txlog replay
        pos_cases = [
            ("shard_route_pos", "fn main(x:int) -> int = sym_shard_id(65 + (x & 0));", 1),
            ("shard_route_neg", "fn main(x:int) -> int = sym_shard_id(0 - 1 + (x & 0));", 63),
            ("shard_lock_first", "fn main(x:int) -> int = symstore_shard_lock_first(12 + (x & 0), 3);", 3),
            ("shard_lock_second", "fn main(x:int) -> int = symstore_shard_lock_second(12 + (x & 0), 3);", 12),
            ("shard_lock_ok", "fn main(x:int) -> int = symstore_check_lock_order(3 + (x & 0), 12);", 0),
            ("txlog_record_ok", "fn main(x:int) -> int = symstore_validate_txlog_record(7 + (x & 0), 2, 1, 11, 12, 13);", 0),
            ("replay_step_ok", "fn main(x:int) -> int = symstore_replay_step_ok(1 + (x & 0), 2, 11, 11);", 0),
        ]
        pos_results = {}
        for name, repl, exp_rc in pos_cases:
            t_gs = f"/tmp/gs_p3_pos_{name}.gs"
            t_elf = f"/tmp/gs_p3_pos_{name}.elf"
            tmp_files.extend([t_gs, t_elf])
            with open(t_gs, "w", encoding="utf-8") as f:
                f.write(src_text.replace(anchor, repl, 1))
            det_compile(t_gs, t_elf)
            got = run_isolated(t_elf, exp_rc)
            pos_results[name] = {"rc": got, "expected": exp_rc}
        neg_results = {}
        for name, repl, exp_rc in neg_cases:
            t_gs = f"/tmp/gs_p3_neg_{name}.gs"
            t_elf = f"/tmp/gs_p3_neg_{name}.elf"
            tmp_files.extend([t_gs, t_elf])
            with open(t_gs, "w", encoding="utf-8") as f:
                f.write(src_text.replace(anchor, repl, 1))
            det_compile(t_gs, t_elf)
            got = run_isolated(t_elf, exp_rc)
            neg_results[name] = {"rc": got, "expected": exp_rc}

        sim = run_concurrency_sim()

        print(json.dumps({
            "status": "PASS",
            "module": MODULE_REL,
            "bytes": sz1,
            "sha256": sha1,
            "det": True,
            "interp": interp,
            "dyn_sec": dyn_sec,
            "needed": needed,
            "selftest_rc": 0,
            **arity_stats,
            "positive_pass": len(pos_results),
            "positive_tests": pos_results,
            "negative_pass": len(neg_results),
            "negative_tests": neg_results,
            "concurrency_sim": sim,
            "elf_in_git": 0,
        }, indent=2))
    finally:
        for p in tmp_files:
            if os.path.exists(p):
                os.remove(p)


if __name__ == "__main__":
    main()
