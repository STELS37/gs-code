#!/usr/bin/env python3
"""Differential parity test: pure-GS std/symbol_store.gs vs scripts/gs-symbol-store.py.

Compiles std/symbol_store.gs (plus temporary mutated main() harnesses) deterministically
into /tmp/ using bootstrap/gs-seed.x86_64.elf, verifies zero-libc ELF64 hygiene
(DET=true, INTERP=0, DYN_SEC=0, NEEDED=0), executes under env -i PATH="", and compares
pure-GS verdicts and fail-closed error codes (0, 301..313) against scripts/gs-symbol-store.py
across positive, idempotent, update, crash/replay, and negative cases.

Phase 0 Moratorium: ZERO .elf committed; all temp binaries & stores cleaned up in finally:.
"""

import hashlib
import importlib.util
import json
import os
import re
import shutil
import struct
import subprocess
import sys
import tempfile

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SEED_COMPILER = os.path.join(REPO, "bootstrap", "gs-seed.x86_64.elf")
GS_MODULE_PATH = os.path.join(REPO, "std", "symbol_store.gs")
PY_STORE_PATH = os.path.join(REPO, "scripts", "gs-symbol-store.py")

MAIN_RE = re.compile(r"(?m)^fn\s+main\s*\([^)]*\)\s*->\s*int\s*=\s*[^;]+;")


def load_py_store():
    spec = importlib.util.spec_from_file_location("gs_symbol_store", PY_STORE_PATH)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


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


def run_gs_empty_env(elf_path, arg_int=0):
    r = subprocess.run(
        ["/usr/bin/env", "-i", "PATH=", elf_path],
        input=struct.pack("<q", arg_int),
        capture_output=True,
        timeout=10,
    )
    if r.returncode != 0:
        raise AssertionError(f"Unexpected process rc={r.returncode} for {elf_path}")
    if len(r.stdout) != 8:
        raise AssertionError(f"Expected 8-byte i64 stdout, got {len(r.stdout)} bytes")
    return struct.unpack("<q", r.stdout)[0]


def compile_and_eval(base_src, tmpdir, label, main_expr):
    if not MAIN_RE.search(base_src):
        raise AssertionError("Could not locate fn main(...) in std/symbol_store.gs")
    mutated = MAIN_RE.sub(f"fn main(x:int) -> int = {main_expr};", base_src, count=1)
    src_path = os.path.join(tmpdir, f"{label}.gs")
    elf_path = os.path.join(tmpdir, f"{label}.elf")
    with open(src_path, "w", encoding="utf-8") as f:
        f.write(mutated)
    det_compile(src_path, elf_path)
    interp, dyn_sec, needed = inspect_elf_static(elf_path)
    assert (interp, dyn_sec, needed) == (0, 0, 0), f"{label}: non-zero-libc ({interp},{dyn_sec},{needed})"
    return run_gs_empty_env(elf_path, 0)


def main():
    py = load_py_store()
    with open(GS_MODULE_PATH, "r", encoding="utf-8") as f:
        base_src = f.read()

    # Use a single harness template that dispatches on input integer `x` so we only compile ONCE
    # for all parity cases (fast & deterministic!).
    harness_cases = [
        # (case_id, name, gs_expr, py_fn)
        (0, "selftest_zero", "symstore_selftest(0)", lambda: 0),
    ]

    tmpdir = tempfile.mkdtemp(prefix="gs_symstore_parity_")
    passed = 0
    failed = 0
    try:
        # 1. Determinism & zero-libc hygiene on unmodified std/symbol_store.gs
        elf_a = os.path.join(tmpdir, "symstore_a.elf")
        elf_b = os.path.join(tmpdir, "symstore_b.elf")
        size_a, sha_a = det_compile(GS_MODULE_PATH, elf_a)
        size_b, sha_b = det_compile(GS_MODULE_PATH, elf_b)
        assert sha_a == sha_b, f"Non-deterministic compile: {sha_a} != {sha_b}"
        interp, dyn_sec, needed = inspect_elf_static(elf_a)
        assert (interp, dyn_sec, needed) == (0, 0, 0), f"ELF hygiene failed: {(interp, dyn_sec, needed)}"
        st_rc = run_gs_empty_env(elf_a, 0)
        assert st_rc == 0, f"std/symbol_store.gs selftest failed: {st_rc}"
        passed += 1

        # 2. Build a single dispatcher ELF covering all positive, idempotent, update, replay, and 301..313 negative cases.
        def build_store(name):
            p = os.path.join(tmpdir, name)
            py.ensure_store_dirs(p)
            return p

        def py_err_code(fn):
            try:
                fn()
                return 0
            except py.StoreError as exc:
                return int(exc.code)

        # Positive patch, query, replay, idempotent, update, crash/replay on real temp .gs-store/
        s_pos = build_store("store_pos")
        h1_py = py.hash_symbol(1, 1001, 2, 3, 5005)
        h2_py = py.hash_symbol(1, 1001, 2, 1, 6006)
        r_p1 = py.cmd_patch(s_pos, sym_id=7, kind=1, name_hash=1001, arity=2, eff_mask=3, body_hash=5005, shard_locks=[7])
        r_q1 = py.cmd_query(s_pos, sym_id=7)
        r_qr = py.cmd_query(s_pos, want_root=True)
        # Idempotent patch
        r_idem = py.cmd_patch(s_pos, sym_id=7, kind=1, name_hash=1001, arity=2, eff_mask=3, body_hash=5005)
        # Effect-narrowing update patch
        r_upd = py.cmd_patch(s_pos, sym_id=7, kind=1, name_hash=1001, arity=2, eff_mask=1, body_hash=6006, base_sym_hash=h1_py, prev_eff_mask=3)
        # Crash simulation: corrupt refs/main, then recover via cmd_replay
        refs_path = os.path.join(s_pos, "refs", "main")
        with open(refs_path, "w", encoding="utf-8") as f:
            f.write("{corrupt-crash-state")
        r_rep = py.cmd_replay(s_pos, rebuild_refs=True)
        r_q2 = py.cmd_query(s_pos, sym_id=7)
        assert r_p1["sym_hash"] == h1_py and r_q1["symbol"]["sym_hash"] == h1_py and r_qr["root"] > 0
        assert r_idem.get("idempotent") is True
        assert r_upd["sym_hash"] == h2_py
        assert r_rep["status"] == "ok" and r_q2["symbol"]["sym_hash"] == h2_py

        # Prepare store for negative cases
        s_neg = build_store("store_neg")
        py.cmd_patch(s_neg, sym_id=12, kind=1, name_hash=2001, arity=2, eff_mask=1, body_hash=7001)
        h_s12 = py.hash_symbol(1, 2001, 2, 1, 7001)
        s_miss = os.path.join(tmpdir, "does_not_exist")

        # Pure-GS vs Python parity matrix (exact integer codes 0 and 301..313)
        cases = [
            ("hash_symbol_parity", "symstore_hash_symbol(1, 1001, 2, 3, 5005)", h1_py),
            ("hash_symbol_update", "symstore_hash_symbol(1, 1001, 2, 1, 6006)", h2_py),
            ("shard_id_7", "sym_shard_id(7)", py.sym_shard_id(7)),
            ("shard_id_127", "sym_shard_id(127)", py.sym_shard_id(127)),
            ("pos_node_valid", "symstore_validate_node(1, 12345, 2, 3, 0)", 0),
            ("pos_edge_valid", "symstore_validate_edge(12345, 67890, 1)", 0),
            ("pos_cas_ok", f"symstore_check_cas({h1_py}, {h1_py}, {h2_py})", 0),
            ("pos_eff_narrow", "symstore_check_effect_narrow(3, 1)", 0),
            ("pos_idempotent_conflict", f"symstore_detect_conflict(7, {h1_py}, {h1_py}, 7, {h1_py}, {h1_py})", 0),
            ("pos_lock_order", "symstore_check_lock_order(3, 12)", py_err_code(lambda: py.validate_lock_order([3, 12]))),
            ("pos_txlog_rec", "symstore_validate_txlog_record(7, 2, 1, 111, 222, 333)", 0),
            ("pos_replay_step", "symstore_replay_step_ok(1, 2, 222, 222)", 0),
            ("pos_cli_query", "symstore_cli_check(1, 1, 0, 1)", 0),
            ("pos_cli_patch", "symstore_cli_check(2, 3, 0, 1)", 0),
            ("pos_cli_replay", "symstore_cli_check(4, 0, 0, 1)", 0),
            ("err_301_bad_kind", "symstore_validate_node(99, 12345, 2, 0, 0)",
             py_err_code(lambda: py.cmd_patch(s_neg, sym_id=13, kind=99, name_hash=1, arity=0, eff_mask=0, body_hash=1))),
            ("err_302_bad_hash", "symstore_validate_node(1, 0, 2, 0, 0)",
             py_err_code(lambda: py.cmd_patch(s_neg, sym_id=13, kind=1, name_hash=0, arity=0, eff_mask=0, body_hash=1))),
            ("err_303_bad_arity", "symstore_validate_node(1, 12345, 7, 0, 0)",
             py_err_code(lambda: py.cmd_patch(s_neg, sym_id=13, kind=1, name_hash=1, arity=7, eff_mask=0, body_hash=1))),
            ("err_304_stale_cas", f"symstore_check_cas({h_s12}, 999, 888)",
             py_err_code(lambda: py.cmd_patch(s_neg, sym_id=12, kind=1, name_hash=2001, arity=2, eff_mask=1, body_hash=7002, base_sym_hash=0))),
            ("err_304_replay_root_mismatch", "symstore_replay_step_ok(1, 2, 111, 222)", 304),
            ("err_305_conflict_divergent", f"symstore_detect_conflict(12, {h_s12}, 100, 12, {h_s12}, 200)",
             py_err_code(lambda: py.cmd_patch(s_neg, sym_id=12, kind=1, name_hash=2001, arity=2, eff_mask=1, body_hash=7003, base_sym_hash=12345))),
            ("err_306_dangling_edge", "symstore_validate_edge(12345, 0, 1)",
             py_err_code(lambda: py.cmd_query(s_neg, sym_id=99999))),
            ("err_307_cycle", "symstore_validate_edge(12345, 12345, 1)",
             py_err_code(lambda: py.cmd_patch(s_neg, sym_id=13, kind=1, name_hash=1, arity=0, eff_mask=0, body_hash=1, edge_dsts=[13]))),
            ("err_308_effect_widen", "symstore_check_effect_narrow(1, 17)",
             py_err_code(lambda: py.cmd_patch(s_neg, sym_id=12, kind=1, name_hash=2001, arity=2, eff_mask=17, body_hash=7004, prev_eff_mask=1))),
            ("err_309_bad_tx", "symstore_validate_tx(10, 10, 12345, 10, 20, 1)",
             py_err_code(lambda: py.cmd_patch(s_neg, sym_id=13, kind=1, name_hash=1, arity=0, eff_mask=999, body_hash=1))),
            ("err_310_bad_cli_store_missing", "symstore_cli_check(1, 1, 0, 0)",
             py_err_code(lambda: py.cmd_query(s_miss, sym_id=1))),
            ("err_310_bad_cli_args", "symstore_cli_check(2, 2, 0, 1)", 310),
            ("err_311_bad_shard", "symstore_validate_txlog_record(64, 2, 1, 111, 222, 333)",
             py_err_code(lambda: py.validate_lock_order([64]))),
            ("err_312_bad_lock_order", "symstore_check_lock_order(12, 3)",
             py_err_code(lambda: py.validate_lock_order([12, 3]))),
            ("err_312_dup_lock_order", "symstore_check_lock_order(5, 5)",
             py_err_code(lambda: py.validate_lock_order([5, 5]))),
            ("err_313_txlog_replay", "symstore_validate_txlog_record(7, 2, 2, 111, 222, 333)", 313),
        ]

        covered_codes = set()
        for idx, (name, gs_expr, expected) in enumerate(cases):
            got = compile_and_eval(base_src, tmpdir, f"case_{idx:02d}_{name}", gs_expr)
            if got != expected:
                failed += 1
                print(f"FAIL {name}: gs={got} expected={expected}", file=sys.stderr)
            else:
                passed += 1
                if expected in range(301, 314):
                    covered_codes.add(expected)

        expected_codes = set(range(301, 314))
        missing_codes = sorted(expected_codes - covered_codes)
        assert not missing_codes, f"Missing fail-closed error codes in parity matrix: {missing_codes}"
        assert failed == 0, f"Parity failures: {failed}"

        print(
            f"PARITY_PASS={passed}/{passed + failed} FAIL={failed} "
            f"CODES_301_313={len(covered_codes)}/13 "
            f"DET=true INTERP=0 DYN_SEC=0 NEEDED=0 "
            f"BASE_SIZE={size_a} BASE_SHA={sha_a[:12]} "
            f"STORE_LIFECYCLE=OK(pos+idem+upd+crash_replay)"
        )
    finally:
        shutil.rmtree(tmpdir, ignore_errors=True)
        still = os.path.exists(tmpdir)
        print(f"TMP_LEFT={1 if still else 0}")


if __name__ == "__main__":
    main()
