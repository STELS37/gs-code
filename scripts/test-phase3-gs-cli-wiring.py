#!/usr/bin/env python3
"""End-to-end smoke test for Phase 3 CLI wiring in scripts/gs.

Exercises:
  scripts/gs sym-patch -> scripts/gs sym-query -> scripts/gs sym-replay --rebuild-refs
on an isolated temporary .gs-store/ in /tmp/ (removed in finally:), plus
fail-closed negative checks matching std/symbol_store.gs error codes.
"""

import json
import os
import shutil
import subprocess
import sys
import tempfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
GS_CLI = os.path.join(ROOT, "scripts", "gs")

ERR_OK = 0
ERR_BAD_KIND = 301
ERR_BAD_ARITY = 303
ERR_STALE_CAS = 304
ERR_EFFECT_WIDEN = 308
ERR_BAD_CLI = 310
ERR_BAD_LOCK_ORDER = 312
ERR_TXLOG_REPLAY = 313


def run_gs(*args):
    proc = subprocess.run(
        [GS_CLI, *args],
        cwd=ROOT,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )
    out = proc.stdout.strip()
    err = proc.stderr.strip()
    data = None
    if out:
        try:
            data = json.loads(out)
        except json.JSONDecodeError:
            data = None
    err_data = None
    if err:
        try:
            err_data = json.loads(err)
        except json.JSONDecodeError:
            err_data = None
    return proc.returncode, data, err_data, out, err


def main():
    passed = 0
    failed = 0

    def check(name, cond, detail=""):
        nonlocal passed, failed
        if cond:
            passed += 1
        else:
            failed += 1
            print(f"FAIL: {name} ({detail})", file=sys.stderr)

    tmp = tempfile.mkdtemp(prefix="gs_p3_cli_wiring_")
    store = os.path.join(tmp, ".gs-store")
    try:
        # 1. help output exposes sym-query, sym-patch, sym-replay
        rc, _, _, out, err = run_gs("help")
        check("help_exposes_sym_cmds", rc == 0 and all(k in out for k in ("sym-query", "sym-patch", "sym-replay")), f"rc={rc}")

        # 2. sym-query --root on missing store fails closed with ERR_BAD_CLI (310, rc=54)
        rc, _, ed, out, err = run_gs("sym-query", "--store", store, "--root")
        check(
            "query_missing_store_fail_closed",
            rc == (ERR_BAD_CLI % 256) and ed is not None and ed.get("error") == ERR_BAD_CLI,
            f"rc={rc} out={out} err={err}",
        )

        # 3. sym-patch symbol 42 (shard 42) initializes store
        rc, p1, ed, out, err = run_gs(
            "sym-patch", "--store", store,
            "--sym-id", "42",
            "--kind", "1",
            "--name-hash", "1001",
            "--arity", "2",
            "--eff-mask", "3",
            "--body-hash", "2001",
            "--tx-hash", "9001",
        )
        check(
            "patch_sym42_ok",
            rc == ERR_OK and p1 is not None and p1.get("status") == "ok" and p1.get("idempotent") is False and p1.get("shard_id") == 42 and p1.get("seq") == 1,
            f"rc={rc} out={out} err={err}",
        )
        sym42_h1 = p1["sym_hash"] if p1 else 0
        root1 = p1["root"] if p1 else 0
        shard_root1 = p1["shard_root"] if p1 else 0

        # 4. sym-query symbol 42
        rc, q1, ed, out, err = run_gs("sym-query", "--store", store, "--sym-id", "42")
        q1_root_ok = (
            (q1.get("root") == root1)
            if (p1 is not None and p1.get("commit_path") != "shard_head")
            else (q1.get("shard_root") == shard_root1)
        ) if q1 is not None else False
        check(
            "query_sym42_after_patch",
            rc == ERR_OK and q1 is not None and q1.get("symbol", {}).get("sym_hash") == sym42_h1 and q1_root_ok,
            f"rc={rc} out={out} err={err}",
        )

        # 5. idempotent re-patch
        rc, p1_idem, ed, out, err = run_gs(
            "sym-patch", "--store", store,
            "--sym-id", "42",
            "--kind", "1",
            "--name-hash", "1001",
            "--arity", "2",
            "--eff-mask", "3",
            "--body-hash", "2001",
            "--tx-hash", "9001",
        )
        check(
            "patch_sym42_idempotent",
            rc == ERR_OK and p1_idem is not None and p1_idem.get("idempotent") is True and p1_idem.get("root") == root1,
            f"rc={rc} out={out} err={err}",
        )

        # 6. update sym 42 with valid base-sym-hash & narrowed effect mask
        rc, p2, ed, out, err = run_gs(
            "sym-patch", "--store", store,
            "--sym-id", "42",
            "--kind", "1",
            "--name-hash", "1001",
            "--arity", "2",
            "--eff-mask", "1",
            "--prev-eff-mask", "3",
            "--body-hash", "2002",
            "--base-sym-hash", str(sym42_h1),
            "--tx-hash", "9002",
        )
        p2_adv_ok = (
            (
                p2.get("commit_path") == "shard_head"
                and p2.get("epoch_pending") is True
                and p2.get("shard_root") != shard_root1
            )
            if (p2 is not None and p2.get("root") is None)
            else (p2 is not None and p2.get("root") != root1)
        )
        check(
            "patch_sym42_update_ok",
            rc == ERR_OK and p2 is not None and p2.get("idempotent") is False and p2.get("seq") == 2 and p2_adv_ok,
            f"rc={rc} out={out} err={err}",
        )
        sym42_h2 = p2["sym_hash"] if p2 else 0

        # 7. patch sym 100 (shard 36) with ascending shard lock order 36,42
        rc, p3, ed, out, err = run_gs(
            "sym-patch", "--store", store,
            "--sym-id", "100",
            "--kind", "2",
            "--name-hash", "1002",
            "--arity", "1",
            "--eff-mask", "1",
            "--body-hash", "2003",
            "--tx-hash", "9003",
            "--shard-locks", "36,42",
        )
        check(
            "patch_sym100_lock_order_ok",
            rc == ERR_OK and p3 is not None and p3.get("shard_id") == 36 and p3.get("seq") == 1,
            f"rc={rc} out={out} err={err}",
        )
        root_final = p3["root"] if p3 else 0

        # 8. drop refs/main and recover via sym-replay --rebuild-refs
        refs_main = os.path.join(store, "refs", "main")
        if os.path.exists(refs_main):
            os.remove(refs_main)
        rc, rep, ed, out, err = run_gs("sym-replay", "--store", store, "--rebuild-refs")
        check(
            "replay_rebuild_refs_ok",
            rc == ERR_OK and rep is not None and rep.get("root") == root_final and rep.get("replayed_records") == 3,
            f"rc={rc} out={out} err={err}",
        )

        # 9. verify sym-query --sym-id and --root after replay
        rc, q_after, ed, out, err = run_gs("sym-query", "--store", store, "--sym-id", "42")
        check(
            "query_sym42_after_replay",
            rc == ERR_OK and q_after is not None and q_after.get("symbol", {}).get("sym_hash") == sym42_h2 and q_after.get("root") == root_final,
            f"rc={rc} out={out} err={err}",
        )
        rc, qr_after, ed, out, err = run_gs("sym-query", "--store", store, "--root")
        check(
            "query_root_after_replay",
            rc == ERR_OK and qr_after is not None and qr_after.get("root") == root_final,
            f"rc={rc} out={out} err={err}",
        )

        # 10. fail-closed negative checks (POSIX exit code is error % 256; JSON carries exact code)
        rc, _, ed, _, _ = run_gs("sym-replay", "--store", os.path.join(tmp, "missing-store"))
        check("neg_missing_store_replay", rc == (ERR_BAD_CLI % 256) and ed is not None and ed.get("error") == ERR_BAD_CLI, f"rc={rc} ed={ed}")

        rc, _, ed, _, _ = run_gs(
            "sym-patch", "--store", store,
            "--sym-id", "7", "--kind", "99", "--name-hash", "1", "--arity", "1", "--eff-mask", "1", "--body-hash", "1",
        )
        check("neg_bad_kind", rc == (ERR_BAD_KIND % 256) and ed is not None and ed.get("error") == ERR_BAD_KIND, f"rc={rc} ed={ed}")

        rc, _, ed, _, _ = run_gs(
            "sym-patch", "--store", store,
            "--sym-id", "7", "--kind", "1", "--name-hash", "1", "--arity", "99", "--eff-mask", "1", "--body-hash", "1",
        )
        check("neg_bad_arity", rc == (ERR_BAD_ARITY % 256) and ed is not None and ed.get("error") == ERR_BAD_ARITY, f"rc={rc} ed={ed}")

        rc, _, ed, _, _ = run_gs(
            "sym-patch", "--store", store,
            "--sym-id", "7", "--kind", "1", "--name-hash", "1", "--arity", "1", "--eff-mask", "1", "--body-hash", "1",
            "--expected-root", "999999",
        )
        check("neg_stale_cas_root", rc == (ERR_STALE_CAS % 256) and ed is not None and ed.get("error") == ERR_STALE_CAS, f"rc={rc} ed={ed}")

        rc, _, ed, _, _ = run_gs(
            "sym-patch", "--store", store,
            "--sym-id", "42", "--kind", "1", "--name-hash", "1001", "--arity", "2", "--eff-mask", "7", "--prev-eff-mask", "1",
            "--body-hash", "2009", "--base-sym-hash", str(sym42_h2),
        )
        check("neg_effect_widen", rc == (ERR_EFFECT_WIDEN % 256) and ed is not None and ed.get("error") == ERR_EFFECT_WIDEN, f"rc={rc} ed={ed}")

        rc, _, ed, _, _ = run_gs(
            "sym-patch", "--store", store,
            "--sym-id", "100", "--kind", "2", "--name-hash", "1002", "--arity", "1", "--eff-mask", "1", "--body-hash", "2004",
            "--shard-locks", "42,10",
        )
        check("neg_bad_lock_order", rc == (ERR_BAD_LOCK_ORDER % 256) and ed is not None and ed.get("error") == ERR_BAD_LOCK_ORDER, f"rc={rc} ed={ed}")

        # 11. corrupt txlog -> sym-replay fails closed with ERR_TXLOG_REPLAY (313, rc=57)
        shard_tx_dir = os.path.join(store, "txlog", "shard-2a")
        tx_files = sorted(f for f in os.listdir(shard_tx_dir) if f.endswith(".tx"))
        with open(os.path.join(shard_tx_dir, tx_files[-1]), "wb") as f:
            f.write(b"{truncated")
        rc, _, ed, _, _ = run_gs("sym-replay", "--store", store)
        check("neg_corrupt_txlog_replay", rc == (ERR_TXLOG_REPLAY % 256) and ed is not None and ed.get("error") == ERR_TXLOG_REPLAY, f"rc={rc} ed={ed}")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

    total = passed + failed
    print(f"TEST_PHASE3_GS_CLI_WIRING PASS={passed}/{total} FAIL={failed}")
    return 0 if failed == 0 else 1


# --- merged scripts/test-gs-run-tcfp-cache.py (--selftest-tcfp-cache) ---
if '--selftest-tcfp-cache' in __import__('sys').argv[1:]:
    import sys as _sys
    _old_argv = _sys.argv[:]
    _sys.argv = [_old_argv[0]] + [a for a in _old_argv[1:] if a != '--selftest-tcfp-cache']
    _ns = {'__name__': '__main__', '__file__': 'scripts/test-phase3-gs-cli-wiring.py'}
    try:
        exec(compile('#!/usr/bin/env python3\n"""Correctness, invalidation, fail-closed corruption, and --batch tests for scripts/gs-run.sh TC_FP cache."""\nimport json\nimport os\nimport shutil\nimport subprocess\nimport sys\nimport tempfile\nimport time\nfrom pathlib import Path\n\nREPO = Path(__file__).resolve().parents[1]\nGS_RUN_SRC = REPO / "scripts" / "gs-run.sh"\n\nPROBE_GS = "fn add2(a: int, b: int) -> int = a + b;\\n"\nTASK_A_GS = """fn task_a_invoice(qty: int, unit_price: int, discount_bp: int, tax_bp: int, credit_limit: int, out_op: int) -> int =\n  ((qty < 0) || (unit_price < 0) || (discount_bp < 0) || (discount_bp > 10000) || (tax_bp < 0) || (tax_bp > 5000) || (credit_limit < 0)) ?\n    ((out_op == 0) ? 101 : 0) :\n  let subtotal = qty * unit_price in\n  let disc_amt = (subtotal * discount_bp) / 10000 in\n  let net = subtotal - disc_amt in\n  let tax = (net * tax_bp) / 10000 in\n  let total = net + tax in\n  (total > credit_limit) ?\n    ((out_op == 0) ? 102 : ((out_op == 1) ? total : ((out_op == 2) ? credit_limit : ((out_op == 3) ? tax : disc_amt)))) :\n  let rem = credit_limit - total in\n  (out_op == 0) ? 0 :\n  (out_op == 1) ? total :\n  (out_op == 2) ? rem :\n  (out_op == 3) ? tax :\n  (out_op == 4) ? disc_amt : 101;\n"""\n\n\ndef run_cmd(args, env=None, stdin_bytes=None):\n    t0 = time.perf_counter()\n    p = subprocess.run(args, env=env, input=stdin_bytes, capture_output=True)\n    return p.returncode, p.stdout, p.stderr, (time.perf_counter() - t0) * 1000.0\n\n\ndef build_isolated_root(tmp: Path) -> Path:\n    root = tmp / "repo"\n    for d in ("scripts", "bootstrap/stages", "apps/pure-gs", ".gs-cache"): (root / d).mkdir(parents=True)\n    shutil.copy2(GS_RUN_SRC, root / "scripts/gs-run.sh")\n    os.chmod(root / "scripts/gs-run.sh", 0o755)\n    shutil.copy2(REPO / "bootstrap/gs-seed.x86_64.elf", root / "bootstrap/gs-seed.x86_64.elf")\n    for f in (REPO / "bootstrap/stages").iterdir():\n        if f.is_file(): shutil.copy2(f, root / "bootstrap/stages" / f.name)\n    return root\n\n\ndef read_cache_fp(cache_file: Path) -> str:\n    lines = cache_file.read_text(encoding="utf-8").splitlines()\n    assert len(lines) >= 2, f"cache too short: {lines}"\n    assert lines[0].startswith("v1 "), f"bad header: {lines[0]}"\n    return lines[0][3:].strip()\n\n\ndef main() -> int:\n    tmp = Path(tempfile.mkdtemp(prefix="gs_tcfp_test_"))\n    passed = 0\n    try:\n        root = build_isolated_root(tmp)\n        gs_run = str(root / "scripts" / "gs-run.sh")\n        cache_file = root / ".gs-cache" / "tc_fp.cache"\n        probe = tmp / "probe.gs"\n        probe.write_text(PROBE_GS, encoding="utf-8")\n        task_a = tmp / "task_a.gs"\n        task_a.write_text(TASK_A_GS, encoding="utf-8")\n        atlas = root / "bootstrap" / "stages" / "native-record-instruction-atlas.s32"\n        orig_atlas = atlas.read_bytes()\n        orig_stat = atlas.stat()\n\n        # 1. Cold run populates tc_fp.cache\n        rc, out, err, cold_ms = run_cmd(["sh", gs_run, str(probe), "7", "5"])\n        assert rc == 0 and out.decode().strip() == "12", (rc, out, err)\n        assert cache_file.exists(), "tc_fp.cache was not created"\n        fp0 = read_cache_fp(cache_file)\n        assert len(fp0) == 64 and all(c in "0123456789abcdef" for c in fp0), fp0\n        passed += 1\n\n        # 2. Warm run hits cache and is dramatically faster than cold SHA-256\n        rc, out, err, warm_ms = run_cmd(["sh", gs_run, str(probe), "10", "20"])\n        assert rc == 0 and out.decode().strip() == "30", (rc, out, err)\n        assert read_cache_fp(cache_file) == fp0\n        assert warm_ms < cold_ms, f"expected warm ({warm_ms:.1f}ms) < cold ({cold_ms:.1f}ms)"\n        passed += 1\n\n        # 3. Byte + mtime change invalidates cache immediately\n        mut = bytearray(orig_atlas)\n        mut[0] ^= 0xFF\n        atlas.write_bytes(bytes(mut))\n        os.utime(atlas, ns=(orig_stat.st_atime_ns, orig_stat.st_mtime_ns + 1_000_000_000))\n        rc, out, err, _ = run_cmd(["sh", gs_run, "--list"])\n        assert rc == 0, (rc, out, err)\n        fp1 = read_cache_fp(cache_file)\n        assert fp1 != fp0, f"cache failed to invalidate on byte+mtime change: {fp1} == {fp0}"\n        passed += 1\n\n        # 4. Restore byte & mtime -> returns to fp0\n        atlas.write_bytes(orig_atlas)\n        os.utime(atlas, ns=(orig_stat.st_atime_ns, orig_stat.st_mtime_ns))\n        rc, out, err, _ = run_cmd(["sh", gs_run, "--list"])\n        assert rc == 0, (rc, out, err)\n        fp_restored = read_cache_fp(cache_file)\n        assert fp_restored == fp0, f"expected restored fp0={fp0}, got {fp_restored}"\n        passed += 1\n\n        # 5. Size change WITH EXACT SAME mtime_ns invalidates cache immediately\n        atlas.write_bytes(orig_atlas + b"\\x00")\n        os.utime(atlas, ns=(orig_stat.st_atime_ns, orig_stat.st_mtime_ns))\n        rc, out, err, _ = run_cmd(["sh", gs_run, "--list"])\n        assert rc == 0, (rc, out, err)\n        fp2 = read_cache_fp(cache_file)\n        assert fp2 != fp0, f"cache failed to invalidate on size-only change: {fp2} == {fp0}"\n        passed += 1\n\n        # 6. Same-size + same-mtime 1-byte tamper: --verify-toolchain FAILS CLOSED\n        atlas.write_bytes(orig_atlas)\n        os.utime(atlas, ns=(orig_stat.st_atime_ns, orig_stat.st_mtime_ns))\n        # Seed clean cache first\n        rc, out, err, _ = run_cmd(["sh", gs_run, "--verify-toolchain", "--list"])\n        assert rc == 0, (rc, out, err)\n        assert read_cache_fp(cache_file) == fp0\n        # Now flip 1 byte and restore exact mtime_ns\n        tampered = bytearray(orig_atlas)\n        tampered[4] ^= 0x01\n        atlas.write_bytes(bytes(tampered))\n        os.utime(atlas, ns=(orig_stat.st_atime_ns, orig_stat.st_mtime_ns))\n        rc, out, err, _ = run_cmd(["sh", gs_run, "--verify-toolchain", "--list"])\n        assert rc != 0 and b"mismatch" in err, (rc, out, err)\n        # Restore atlas\n        atlas.write_bytes(orig_atlas)\n        os.utime(atlas, ns=(orig_stat.st_atime_ns, orig_stat.st_mtime_ns))\n        passed += 1\n\n        # 7. Corrupt cache cases ALL fail closed\n        for label, content in [\n            ("empty", ""),\n            ("bad_version", "v2 " + fp0 + "\\nfoo|1|2\\n"),\n            ("short_hex", "v1 deadbeef\\nfoo|1|2\\n"),\n            ("non_hex", "v1 " + ("z" * 64) + "\\nfoo|1|2\\n"),\n            ("missing_manifest", "v1 " + fp0 + "\\n"),\n        ]:\n            cache_file.write_text(content, encoding="utf-8")\n            rc, out, err, _ = run_cmd(["sh", gs_run, str(probe), "1", "2"])\n            assert rc != 0 and b"corrupt TC_FP cache" in err, (label, rc, out, err)\n            if label == "bad_version":\n                assert b"corrupt TC_FP cache format" in err, (label, rc, out, err)\n        # Remove corrupt cache and ensure clean recovery\n        cache_file.unlink()\n        rc, out, err, _ = run_cmd(["sh", gs_run, str(probe), "3", "4"])\n        assert rc == 0 and out.decode().strip() == "7", (rc, out, err)\n        assert read_cache_fp(cache_file) == fp0\n        passed += 1\n\n        # 8. --batch mode: plain, --json, --fields, comment/blank skip, error paths\n        rc, out, err, _ = run_cmd(\n            ["sh", gs_run, "--batch", str(probe)],\n            stdin_bytes=b"# header\\n\\n7 3\\n10 20\\n100 23\\n",\n        )\n        assert rc == 0 and out.decode().strip().splitlines() == ["10", "30", "123"], (rc, out, err)\n        rc, out, err, _ = run_cmd(\n            ["sh", gs_run, "--json", "--batch", str(probe)],\n            stdin_bytes=b"7 3\\n10 20\\n",\n        )\n        assert rc == 0, (rc, out, err)\n        rows = [json.loads(ln) for ln in out.decode().strip().splitlines()]\n        assert [r["result"] for r in rows] == [10, 30] and all(r["rc"] == 0 for r in rows), rows\n        rc, out, err, _ = run_cmd(\n            ["sh", gs_run, "--json", "--batch", "--fields", "status,total,remaining_credit,tax,discount_amt", str(task_a)],\n            stdin_bytes=b"2 500 1000 1000 2000\\n",\n        )\n        assert rc == 0, (rc, out, err)\n        row_a = json.loads(out.decode().strip())\n        assert row_a["fields"] == {"status": 0, "total": 990, "remaining_credit": 1010, "tax": 90, "discount_amt": 100}, row_a\n        # Invalid batch input fails closed rc=2\n        rc, out, err, _ = run_cmd(["sh", gs_run, "--batch", str(probe)], stdin_bytes=b"7 nope\\n")\n        assert rc == 2 and b"invalid decimal i64" in err, (rc, out, err)\n        rc, out, err, _ = run_cmd(["sh", gs_run, "--batch", str(probe), "1", "2"])\n        assert rc == 2 and b"do not pass positional args" in err, (rc, out, err)\n        rc, out, err, _ = run_cmd(\n            ["sh", gs_run, "--batch", "--fields", "status,,total", str(task_a)],\n            stdin_bytes=b"2 500 1000 1000 2000\\n",\n        )\n        assert rc == 2 and b"empty field name" in err, (rc, out, err)\n        passed += 1\n\n        # 9. Explicit --no-sandbox opt-out matches default Landlock output\n        rc, out_ns, err_ns, _ = run_cmd(["sh", gs_run, "--no-sandbox", str(probe), "7", "3"])\n        assert rc == 0 and out_ns.strip() == b"10", f"no-sandbox failed: rc={rc} out={out_ns!r} err={err_ns!r}"\n        passed += 1\n\n        # 10. Negative test: missing SEED_BIN fails closed (does not silently drop to unsandboxed)\n        seed_path = root / "bootstrap" / "gs-seed.x86_64.elf"\n        seed_saved = tmp / "gs-seed.saved.elf"\n        shutil.move(str(seed_path), str(seed_saved))\n        try:\n            rc, out_m, err_m, _ = run_cmd(["sh", gs_run, str(probe), "7", "3"])\n            assert rc == 2, f"missing SEED_BIN should fail rc=2, got rc={rc} out={out_m!r} err={err_m!r}"\n            assert b"missing or not executable" in err_m and b"--no-sandbox" in err_m, f"unexpected stderr: {err_m!r}"\n            passed += 1\n\n            # 11. Negative/tamper test: stale pre-Landlock SEED_BIN fails closed with actionable guidance\n            seed_path.write_text("#!/bin/sh\\necho \'ERR: unknown flag: --sandbox-landlock (try --help)\' >&2\\nexit 2\\n", encoding="utf-8")\n            os.chmod(seed_path, 0o755)\n            rc, out_s, err_s, _ = run_cmd(["sh", gs_run, str(probe), "7", "3"])\n            assert rc == 2, f"stale SEED_BIN should fail rc=2, got rc={rc} out={out_s!r} err={err_s!r}"\n            assert b"stale/pre-Landlock" in err_s and b"--no-sandbox" in err_s, f"unexpected stderr: {err_s!r}"\n            passed += 1\n        finally:\n            if seed_path.exists() or seed_path.is_symlink():\n                seed_path.unlink()\n            shutil.move(str(seed_saved), str(seed_path))\n\n        print(f"GS_RUN_TCFP_CACHE_TESTS=PASS checks={passed}/11 cold_ms={cold_ms:.2f} warm_ms={warm_ms:.2f} speedup={cold_ms/max(warm_ms,0.01):.2f}x")\n        return 0\n    finally:\n        shutil.rmtree(tmp, ignore_errors=True)\n\n\nif __name__ == "__main__":\n    sys.exit(main())\n', 'scripts/test-gs-run-tcfp-cache.py', 'exec'), _ns)
    finally:
        _sys.argv = _old_argv
    raise SystemExit(0)

# --- merged scripts/test-gs-cli-batch-adoption.py (--selftest-cli-batch-adoption) ---
if '--selftest-cli-batch-adoption' in __import__('sys').argv[1:]:
    import sys as _sys
    _old_argv = _sys.argv[:]
    _sys.argv = [_old_argv[0]] + [a for a in _old_argv[1:] if a != '--selftest-cli-batch-adoption']
    _ns = {'__name__': '__main__', '__file__': 'scripts/test-phase3-gs-cli-wiring.py'}
    try:
        exec(compile('#!/usr/bin/env python3\n"""End-to-end integration tests verifying ./scripts/gs run forwards TC_FP cache, --batch, --json, and --fields with parity + fail-closed errors."""\n# --- Unified runner subcommand dispatch (ARCH-1f consolidation) ---\ndef _gs_maybe_dispatch_embedded() -> None:\n    import base64 as _b64, sys as _sys\n    _EMBS = {\n        \'--pkg-cli\': \'IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwoiIiJGYWlsLWNsb3NlZCBjb250cmFjdCB0ZXN0cyBmb3IgaW50ZWdyYXRpb24vcGtnLWNsaS1ncy9nc19wa2dfY2xpLmdzLgoKVmVyaWZpZXM6CiAgMS4gU291cmNlLWxldmVsIGZhaWwtY2xvc2VkIHNlY3VyaXR5IGFuZCBBQkkgY29udHJhY3RzIGFjcm9zcyB3b3JrLCBldm9sdXRpb24sCiAgICAgZXZvbHV0aW9uX3N0b3JlLCBtaWdyYXRpb24tcGxhbiwgbWlncmF0aW9uLWZpbGUsIG1pZ3JhdGlvbi12ZXJpZnksIHBhdGgKICAgICB0cmF2ZXJzYWwgcmVqZWN0aW9uIChoYXNfZG90ZG90KSwgbm9mb2xsb3cgZmlsZSByZWFkcywgSlNPTiB2YWxpZGF0aW9uLAogICAgIGFuZCBkaXJlY3RvcnkgZW50cnkgY291bnRpbmcuCiAgMi4gTGl2ZSBDTEkgZmFpbC1jbG9zZWQgYmVoYXZpb3Igb2YgaW50ZWdyYXRpb24vcGtnLWNsaS1ncy9nc19wa2dfY2xpLmVsZgogICAgIHdoZW4gcHJlc2VudCAoemVyby1saWJjIGVudiAtaSBQQVRIPSIiKS4KIiIiCmZyb20gX19mdXR1cmVfXyBpbXBvcnQgYW5ub3RhdGlvbnMKCmltcG9ydCBvcwppbXBvcnQgcmUKaW1wb3J0IHN1YnByb2Nlc3MKaW1wb3J0IHN5cwpmcm9tIHBhdGhsaWIgaW1wb3J0IFBhdGgKClJPT1QgPSBQYXRoKF9fZmlsZV9fKS5yZXNvbHZlKCkucGFyZW50LnBhcmVudApTUkMgPSBST09UIC8gImludGVncmF0aW9uIiAvICJwa2ctY2xpLWdzIiAvICJnc19wa2dfY2xpLmdzIgpFTEYgPSBST09UIC8gImludGVncmF0aW9uIiAvICJwa2ctY2xpLWdzIiAvICJnc19wa2dfY2xpLmVsZiIKCgpkZWYgX2ZuX2JvZHkodGV4dDogc3RyLCBuYW1lOiBzdHIpIC0+IHN0cjoKICAgIG0gPSByZS5zZWFyY2gocmYiZm4ge3JlLmVzY2FwZShuYW1lKX1cKFteKV0qXClccyotPlxzKmludFxzKj1ccyooLio/KTtccyooPzpcbnwkKSIsIHRleHQsIHJlLlMpCiAgICBhc3NlcnQgbSwgZiJGQUlMIG1pc3NpbmcgZnVuY3Rpb246IHtuYW1lfSIKICAgIHJldHVybiBtLmdyb3VwKDEpCgoKZGVmIG1haW4oKSAtPiBpbnQ6CiAgICBhc3NlcnQgU1JDLmlzX2ZpbGUoKSwgZiJGQUlMIG1pc3Npbmcgc291cmNlOiB7U1JDfSIKICAgIHNyYyA9IFNSQy5yZWFkX3RleHQoZW5jb2Rpbmc9InV0Zi04IikKCiAgICAjIDEuIGhhc19kb3Rkb3QgcmVqZWN0cyBlbXB0eSBwYXRoIChyZXR1cm5zIDEpCiAgICBkZCA9IF9mbl9ib2R5KHNyYywgImhhc19kb3Rkb3QiKQogICAgYXNzZXJ0ICJidWZfYnl0ZShiLCBvZmYpID09IDAgPyAxIDoiIGluIGRkLCAiRkFJTCBoYXNfZG90ZG90X2VtcHR5OiBlbXB0eSBwYXRoIG11c3QgZmFpbCBjbG9zZWQgKDEpIgoKICAgICMgMi4gcmVhZF9maWxlX25vZm9sbG93IHJlamVjdHMgZG90ZG90ICgtMjIpIGFuZCBwcmVzZXJ2ZXMgbmVnYXRpdmUgb3BlbiBmZAogICAgcmZuID0gX2ZuX2JvZHkoc3JjLCAicmVhZF9maWxlX25vZm9sbG93IikKICAgIGFzc2VydCAiaGFzX2RvdGRvdChiLCBwYXRoKSAhPSAwID8gKDAgLSAyMikgOiIgaW4gcmZuLCAiRkFJTCByZWFkX2ZpbGVfbm9mb2xsb3dfZG90ZG90OiBtdXN0IHJldHVybiAtMjIiCiAgICBhc3NlcnQgImZkIDwgMCA/IGZkIDoiIGluIHJmbiwgIkZBSUwgcmVhZF9maWxlX25vZm9sbG93X29wZW5fbmVnOiBtdXN0IHByb3BhZ2F0ZSBuZWdhdGl2ZSBmZCIKCiAgICAjIDMuIHZhbGlkYXRlX2pzb25fb2JqZWN0IGNoZWNrcyBvcGVuaW5nICd7JyAoMTIzKSBhbmQgc3RyaWN0IG9rIGZsYWcgKD09IDEpCiAgICB2am8gPSBfZm5fYm9keShzcmMsICJ2YWxpZGF0ZV9qc29uX29iamVjdCIpCiAgICBhc3NlcnQgIihwID49IGJsZW4gfHwgYnVmX2J5dGUoejMsIGJ1ZiArIHApICE9IDEyMykgPyAwIDoiIGluIHZqbywgIkZBSUwgdmFsaWRhdGVfanNvbl9icmFjZTogbXVzdCByZXF1aXJlICd7JyIKICAgIGFzc2VydCAicmQ2NChrOCwgMTU3MzcyKSA9PSAxID8iIGluIHZqbywgIkZBSUwgdmFsaWRhdGVfanNvbl9va19mbGFnOiBtdXN0IHJlcXVpcmUgb2sgPT0gMSIKCiAgICAjIDQuIGlzX2pzb25fY29udGFpbmVyIHJlamVjdHMgZW1wdHkgYnVmZmVyIGFuZCB1bmtub3duIGxlYWRpbmcgYnl0ZXMKICAgIGlqYyA9IF9mbl9ib2R5KHNyYywgImlzX2pzb25fY29udGFpbmVyIikKICAgIGFzc2VydCAibiA8PSAwID8gMCA6IiBpbiBpamMsICJGQUlMIGlzX2pzb25fY29udGFpbmVyX2VtcHR5OiBuIDw9IDAgbXVzdCByZXR1cm4gMCIKICAgIGFzc2VydCAiYyA9PSAxMjMgPyB2YWxpZGF0ZV9qc29uX29iamVjdCh6Mywgc3RhcnRfb2ZmLCBuKSA6IChjID09IDkxID8gMSA6IDApIiBpbiBpamMsICgKICAgICAgICAiRkFJTCBpc19qc29uX2NvbnRhaW5lcl9hcnI6IG11c3QgcmV0dXJuIDAgZm9yIG5vbi1vYmplY3Qvbm9uLWFycmF5IgogICAgKQoKICAgICMgNS4gRGlyZWN0b3J5IHRyYXZlcnNhbCBza2lwcyBib3RoICcuJyBhbmQgJy4uJyBhbmQgZmFpbHMgY2xvc2VkIG9uIG9wZW4gZXJyb3IgKC0xKQogICAgc2RpciA9IF9mbl9ib2R5KHNyYywgInN0ZXBfZXZfZGlyX2lubmVyIikKICAgIGFzc2VydCAiKGlzX2RvdCA9PSAxIHx8IGlzX2RvdGRvdCA9PSAxKSA/IHowIDogd3I2NCh6MCwgMTk4MDcyLCByZDY0KHowLCAxOTgwNzIpICsgMSkiIGluIHNkaXIsICgKICAgICAgICAiRkFJTCBkaXJfc2tpcF9kb3Q6IG11c3Qgc2tpcCBib3RoIC4gYW5kIC4uIgogICAgKQogICAgY2RpciA9IF9mbl9ib2R5KHNyYywgImNvdW50X2Rpcl9lbnRyaWVzIikKICAgIGFzc2VydCAiZGZkIDwgMCA/ICgwIC0gMSkgOiIgaW4gY2RpciwgIkZBSUwgZGlyX29wZW5fZmFpbDogbXVzdCByZXR1cm4gLTEgb24gb3BlbiBmYWlsdXJlIgoKICAgICMgNi4gd3JrX2NtZF93aXRoX3JlcSBmYWlsLWNsb3NlZCBjb250cmFjdHMgKGRlbGVnYXRlZCBmcm9tIGNtZF93b3JrKQogICAgY3cgPSBfZm5fYm9keShzcmMsICJ3cmtfY21kX3dpdGhfcmVxIikKICAgIGFzc2VydCAiYXJnYyAhPSA0ID8gKHB1dF9lKGIsIDE3MjA4MCwgNjcpICE9IDk5OTk5OTk5OSA/IDEgOiAxKSA6IiBpbiBjdywgKAogICAgICAgICJGQUlMIHdvcmtfYXJnYzRfZ3VhcmQ6IG1pc3NpbmcgcGF5bG9hZCBhcmcgbXVzdCBleGl0IDEiCiAgICApCiAgICBhc3NlcnQgInZhbGlkYXRlX2pzb25fb2JqZWN0KGIsIDAsIHN6KSA9PSAwID8iIGluIGN3LCAiRkFJTCB3b3JrX2pzb25fdmFsaWRhdGU6IG11c3QgcmVqZWN0IGludmFsaWQgSlNPTiIKICAgIGFzc2VydCAicHIgPT0gMyA/IChwdXRfZShiLCAyMDAwMDAsIDg4KSAhPSA5OTk5OTk5OTkgPyAxIDogMSkgOiIgaW4gY3csICgKICAgICAgICAiRkFJTCB3b3JrX2tleV9yZXF1aXJlZDogbXVzdCByZWplY3QgaW52YWxpZCBzY2hlbWEva2V5IgogICAgKQoKICAgICMgNy4gY21kX2V2b2x1dGlvbl9zdG9yZSBmYWlsLWNsb3NlZCBjb250cmFjdHMKICAgIGNlID0gX2ZuX2JvZHkoc3JjLCAiY21kX2V2b2x1dGlvbl9zdG9yZSIpCiAgICBhc3NlcnQgImlzX2V2X2tub3duX29wKGIpID09IDAgPyAocHV0X2UoYiwgMTcyMzc2LCA3NjEpICE9IDk5OTk5OTk5OSA/IDEgOiAxKSA6IiBpbiBjZSwgKAogICAgICAgICJGQUlMIGV2b19rbm93bl9vcF9ndWFyZDogdW5rbm93biBvcCBtdXN0IGV4aXQgMSIKICAgICkKICAgIGFzc2VydCAiaGFzX2RvdGRvdChiLCAxNTA1MjgpICE9IDAgPyAocHV0X2UoYiwgMjAzMjI0LCA0NykgIT0gOTk5OTk5OTk5ID8gMSA6IDEpIDoiIGluIGNlLCAoCiAgICAgICAgIkZBSUwgZXZvX2RvdGRvdF9ndWFyZDogZG90ZG90IHN0b3JlIHBhdGggbXVzdCBleGl0IDEiCiAgICApCiAgICBhc3NlcnQgImFyZ2MgPiA1ID8gKHB1dF9lKGIsIDE3MjM3NiwgNzYxKSAhPSA5OTk5OTk5OTkgPyAxIDogMSkgOiIgaW4gY2UsICgKICAgICAgICAiRkFJTCBldm9fcXVlcnlfYXJnY19jYXA6IHF1ZXJ5IG9wIG11c3QgY2FwIGFyZ2MgPD0gNSIKICAgICkKICAgIGFzc2VydCAiKGlzX2V2X3JlcTFfb3AoYikgPT0gMSAmJiBhcmdjIDwgNSkgPyAocHV0X2UoYiwgMTcyMzc2LCA3NjEpICE9IDk5OTk5OTk5OSA/IDEgOiAxKSA6IiBpbiBjZSwgKAogICAgICAgICJGQUlMIGV2b19yZXExX2d1YXJkOiByZXExIG9wIG11c3QgcmVxdWlyZSBhcmdjID49IDUiCiAgICApCiAgICBhc3NlcnQgIihzdF9lcShiLCAxNTE1NTIsIDIwMjE2MCkgPT0gMSAmJiBhcmdjICE9IDYpID8gKHB1dF9lKGIsIDE3MjM3NiwgNzYxKSAhPSA5OTk5OTk5OTkgPyAxIDogMSkgOiIgaW4gY2UsICgKICAgICAgICAiRkFJTCBldm9fcGFpcl9hcmdjX2d1YXJkOiBwYWlyIG9wIG11c3QgcmVxdWlyZSBhcmdjID09IDYiCiAgICApCgogICAgIyA4LiBjbWRfbWlncmF0aW9uX3BsYW4gJiBjbWRfbWlncmF0aW9uX3ZlcmlmeSBmYWlsLWNsb3NlZCBjb250cmFjdHMKICAgIGNtcF9ib2R5ID0gX2ZuX2JvZHkoc3JjLCAiY21kX21pZ3JhdGlvbl9wbGFuIikKICAgIGFzc2VydCAiKHZhbGlkYXRlX2pzb25fb2JqZWN0KGIsIDAsIHN6KSA9PSAwIHx8IGZpbmRfc3ViKGIsIDAsIHN6LCAyMDIyMzIsIDE4KSA9PSAwKSA/IiBpbiBjbXBfYm9keSwgKAogICAgICAgICJGQUlMIG1pZ19wbGFuX3ZhbGlkYXRlOiBtdXN0IHZhbGlkYXRlIEpTT04gb2JqZWN0IEFORCByZXF1aXJlZCBtYXJrZXIiCiAgICApCiAgICBjbXYgPSBfZm5fYm9keShzcmMsICJjbWRfbWlncmF0aW9uX3ZlcmlmeSIpCiAgICBhc3NlcnQgImlzX2pzb25fY29udGFpbmVyKGIsIDI2MjE0NCwgY3N6KSA9PSAwID8iIGluIGNtdiwgKAogICAgICAgICJGQUlMIG1pZ192ZXJpZnlfY29udGFpbmVyOiBtdXN0IHZhbGlkYXRlIEpTT04gY29udGFpbmVyIgogICAgKQogICAgYXNzZXJ0ICJwICE9IDk5OTk5OTk5OSA/IDMgOiAzIiBpbiBjbXYsICgKICAgICAgICAiRkFJTCBtaWdfdmVyaWZ5X2ZhaWxfcmM6IG11c3QgcmV0dXJuIGZhaWwtY2xvc2VkIHJjPTMiCiAgICApCgogICAgIyA5LiBPcHRpb25hbCBsaXZlIEVMRiBzYW5pdHkgKHVuZGVyIGNsZWFuIG1pbmltYWwgZW52KQogICAgaWYgRUxGLmlzX2ZpbGUoKSBhbmQgb3MuYWNjZXNzKEVMRiwgb3MuWF9PSyk6CiAgICAgICAgcCA9IHN1YnByb2Nlc3MucnVuKFtzdHIoRUxGKSwgIndvcmsiLCAiYm9ndXMiXSwgZW52PXsiUEFUSCI6ICIifSwgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwgdGV4dD1UcnVlLCB0aW1lb3V0PTEwKQogICAgICAgIGFzc2VydCBwLnJldHVybmNvZGUgPT0gMSwgZiJGQUlMIGxpdmUgd29yayBib2d1cyBleHBlY3RlZCByYz0xIGdvdCB7cC5yZXR1cm5jb2RlfSIKICAgICAgICBwMiA9IHN1YnByb2Nlc3MucnVuKFtzdHIoRUxGKSwgImV2b2x1dGlvbiIsICJ1bmtub3duLW9wIiwgIi90bXAiXSwgZW52PXsiUEFUSCI6ICIifSwgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwgdGV4dD1UcnVlLCB0aW1lb3V0PTEwKQogICAgICAgIGFzc2VydCBwMi5yZXR1cm5jb2RlID09IDEsIGYiRkFJTCBsaXZlIGV2b2x1dGlvbiB1bmtub3duLW9wIGV4cGVjdGVkIHJjPTEgZ290IHtwMi5yZXR1cm5jb2RlfSIKICAgICAgICBwMyA9IHN1YnByb2Nlc3MucnVuKFtzdHIoRUxGKSwgIm1pZ3JhdGlvbi12ZXJpZnkiXSwgZW52PXsiUEFUSCI6ICIifSwgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwgdGV4dD1UcnVlLCB0aW1lb3V0PTEwKQogICAgICAgIGFzc2VydCBwMy5yZXR1cm5jb2RlID09IDEsIGYiRkFJTCBsaXZlIG1pZ3JhdGlvbi12ZXJpZnkgbm8tYXJncyBleHBlY3RlZCByYz0xIGdvdCB7cDMucmV0dXJuY29kZX0iCgogICAgcHJpbnQoIlBLR19DTElfQ09OVFJBQ1RTX1BBU1MgY2hlY2tzPTkvOSIpCiAgICByZXR1cm4gMAoKCmlmIF9fbmFtZV9fID09ICJfX21haW5fXyI6CiAgICByYWlzZSBTeXN0ZW1FeGl0KG1haW4oKSkK\',\n    }\n    for _flg in list(_EMBS.keys()):\n        if len(_sys.argv) > 1 and _sys.argv[1] == _flg:\n            _code = _b64.b64decode(_EMBS[_flg]).decode(\'utf-8\')\n            _sys.argv = [_sys.argv[0]] + _sys.argv[2:]\n            _ns = {\'__name__\': \'__main__\', \'__file__\': __file__, \'__package__\': None}\n            exec(compile(_code, _sys.argv[0] + \'::\' + _flg, \'exec\'), _ns)\n            _sys.exit(0)\n_gs_maybe_dispatch_embedded()\n# --- End unified runner dispatch ---\nimport json\nimport struct\nimport os\nimport shutil\nimport subprocess\nimport sys\nimport tempfile\nimport time\nfrom pathlib import Path\n\nREPO = Path(__file__).resolve().parents[1]\nSTAGE = Path(os.environ.get("GS_CLI_STAGE", str(REPO)))\n\nPROBE_GS = "fn add2(a: int, b: int) -> int = a + b;\\n"\nTASK_A_GS = """fn task_a_invoice(qty: int, unit_price: int, discount_bp: int, tax_bp: int, credit_limit: int, out_op: int) -> int =\n  ((qty < 0) || (unit_price < 0) || (discount_bp < 0) || (discount_bp > 10000) || (tax_bp < 0) || (tax_bp > 5000) || (credit_limit < 0)) ?\n    ((out_op == 0) ? 101 : 0) :\n  let subtotal = qty * unit_price in\n  let disc_amt = (subtotal * discount_bp) / 10000 in\n  let net = subtotal - disc_amt in\n  let tax = (net * tax_bp) / 10000 in\n  let total = net + tax in\n  (total > credit_limit) ?\n    ((out_op == 0) ? 102 : ((out_op == 1) ? total : ((out_op == 2) ? credit_limit : ((out_op == 3) ? tax : disc_amt)))) :\n  let rem = credit_limit - total in\n  (out_op == 0) ? 0 :\n  (out_op == 1) ? total :\n  (out_op == 2) ? rem :\n  (out_op == 3) ? tax :\n  (out_op == 4) ? disc_amt : 101;\n"""\n\n\ndef run_cmd(args, env=None, stdin_bytes=None):\n    t0 = time.perf_counter()\n    p = subprocess.run(args, env=env, input=stdin_bytes, capture_output=True)\n    return p.returncode, p.stdout, p.stderr, (time.perf_counter() - t0) * 1000.0\n\n\ndef build_isolated_root(tmp: Path) -> Path:\n    root = tmp / "repo"\n    (root / "scripts").mkdir(parents=True)\n    (root / "bootstrap" / "stages").mkdir(parents=True)\n    (root / "apps" / "pure-gs").mkdir(parents=True)\n    (root / ".gs-cache").mkdir(parents=True)\n    for name in ("gs", "gs-run.sh"):\n        shutil.copy2(STAGE / "scripts" / name, root / "scripts" / name)\n        os.chmod(root / "scripts" / name, 0o755)\n    seed_src = REPO / "bootstrap" / "gs-seed.x86_64.elf"\n    if seed_src.is_file():\n        shutil.copy2(seed_src, root / "bootstrap" / "gs-seed.x86_64.elf")\n    real_stages = REPO / "bootstrap" / "stages"\n    for f in real_stages.iterdir():\n        if f.is_file():\n            shutil.copy2(f, root / "bootstrap" / "stages" / f.name)\n    pure_bin_src = REPO / "selfhost-pure-gs" / "bin"\n    pure_bin_dst = root / "selfhost-pure-gs" / "bin"\n    pure_bin_dst.mkdir(parents=True, exist_ok=True)\n    for bname in ("gs_pack_le.elf", "gs_od_read.elf"):\n        bsrc = pure_bin_src / bname\n        if bsrc.is_file():\n            shutil.copy2(bsrc, pure_bin_dst / bname)\n            os.chmod(pure_bin_dst / bname, 0o755)\n    return root\n\n\ndef read_cache_fp(cache_file: Path) -> str:\n    lines = cache_file.read_text(encoding="utf-8").splitlines()\n    assert len(lines) >= 2 and lines[0].startswith("v1 "), f"bad cache: {lines}"\n    return lines[0][3:].strip()\n\n\ndef main() -> int:\n    tmp = Path(tempfile.mkdtemp(prefix="gs_cli_batch_test_"))\n    passed = 0\n    try:\n        root = build_isolated_root(tmp)\n        gs_cli = str(root / "scripts" / "gs")\n        cache_file = root / ".gs-cache" / "tc_fp.cache"\n        probe = tmp / "probe.gs"\n        probe.write_text(PROBE_GS, encoding="utf-8")\n        task_a = tmp / "task_a.gs"\n        task_a.write_text(TASK_A_GS, encoding="utf-8")\n        atlas = root / "bootstrap" / "stages" / "native-record-instruction-atlas.s32"\n        orig_atlas = atlas.read_bytes()\n        orig_stat = atlas.stat()\n\n        # 1. ./scripts/gs help & run --help document all batch/cache flags\n        rc, out, err, _ = run_cmd([gs_cli, "help"])\n        assert rc == 0, (rc, out, err)\n        txt = out.decode("utf-8")\n        for flag in ("--json", "--fields", "--batch", "--verify-toolchain", "--no-sandbox"):\n            assert flag in txt, f"missing {flag} in gs help"\n        rc, out, err, _ = run_cmd([gs_cli, "run", "--help"])\n        assert rc == 0, (rc, out, err)\n        rtxt = out.decode("utf-8")\n        for flag in ("--json", "--fields", "--batch", "--verify-toolchain", "--no-sandbox"):\n            assert flag in rtxt, f"missing {flag} in gs run --help"\n        passed += 1\n\n        # 2. Cold -> warm TC_FP cache hit via ./scripts/gs run\n        rc, out, err, cold_ms = run_cmd([gs_cli, "run", "--no-sandbox", str(probe), "7", "5"])\n        assert rc == 0 and out.decode().strip() == "12", (rc, out, err)\n        assert cache_file.exists(), "tc_fp.cache missing after cold gs run"\n        fp0 = read_cache_fp(cache_file)\n        assert len(fp0) == 64, fp0\n        rc, out, err, warm_ms = run_cmd([gs_cli, "run", "--no-sandbox", str(probe), "10", "20"])\n        assert rc == 0 and out.decode().strip() == "30", (rc, out, err)\n        assert read_cache_fp(cache_file) == fp0\n        assert warm_ms < cold_ms, f"expected warm ({warm_ms:.1f}ms) < cold ({cold_ms:.1f}ms)"\n        passed += 1\n\n        # 3. Single-call vs --batch parity (plain and --json)\n        inputs = [("7", "3"), ("10", "20"), ("100", "23"), ("0", "42")]\n        expected = [10, 30, 123, 42]\n        for (a, b), exp in zip(inputs, expected):\n            rc, out, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--json", str(probe), a, b])\n            assert rc == 0, (rc, out, err)\n            obj = json.loads(out.decode().strip())\n            assert obj["result"] == exp and obj["rc"] == 0, obj\n        batch_stdin = ("# comment line\\n\\n" + "\\n".join(f"{a} {b}" for a, b in inputs) + "\\n").encode()\n        rc, out, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--batch", str(probe)], stdin_bytes=batch_stdin)\n        assert rc == 0 and [int(x) for x in out.decode().strip().splitlines()] == expected, (rc, out, err)\n        rc, out, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--json", "--batch", str(probe)], stdin_bytes=batch_stdin)\n        assert rc == 0, (rc, out, err)\n        rows = [json.loads(ln) for ln in out.decode().strip().splitlines()]\n        assert [r["result"] for r in rows] == expected and all(r["rc"] == 0 for r in rows), rows\n        passed += 1\n\n        # 4. Single-call vs --batch --fields parity (plain and --json) on multi-field task_a.gs\n        fields = "status,total,remaining_credit,tax,discount_amt"\n        rc, out, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--json", "--fields", fields, str(task_a), "2", "500", "1000", "1000", "2000"])\n        assert rc == 0, (rc, out, err)\n        single_a = json.loads(out.decode().strip())\n        assert single_a["fields"] == {"status": 0, "total": 990, "remaining_credit": 1010, "tax": 90, "discount_amt": 100}, single_a\n        batch_a_in = b"2 500 1000 1000 2000\\n1 1000 0 0 500\\n"\n        rc, out, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--json", "--batch", "--fields", fields, str(task_a)], stdin_bytes=batch_a_in)\n        assert rc == 0, (rc, out, err)\n        b_rows = [json.loads(ln) for ln in out.decode().strip().splitlines()]\n        assert len(b_rows) == 2, b_rows\n        assert b_rows[0]["fields"] == single_a["fields"], (b_rows[0], single_a)\n        assert b_rows[1]["fields"]["status"] == 102 and b_rows[1]["fields"]["total"] == 1000, b_rows[1]\n        rc, out, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--batch", "--fields", fields, str(task_a)], stdin_bytes=b"2 500 1000 1000 2000\\n")\n        assert rc == 0 and out.decode().strip() == "status=0 total=990 remaining_credit=1010 tax=90 discount_amt=100", (rc, out, err)\n        passed += 1\n\n        # 5. Direct cached .elf execution parity (single and --batch)\n        elfs = sorted((root / ".gs-cache").glob("sh_app_*.elf"))\n        assert elfs, "expected cached ELF in .gs-cache"\n        # Find probe ELF by verifying add2(11, 31) == 42\n        probe_elf = None\n        for e in elfs:\n            rc, out, _, _ = run_cmd([gs_cli, "run", "--no-sandbox", str(e), "11", "31"])\n            if rc == 0 and out.decode().strip() == "42":\n                probe_elf = str(e)\n                break\n        assert probe_elf is not None, "could not locate compiled probe ELF"\n        rc, out, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--batch", probe_elf], stdin_bytes=b"11 31\\n2 3\\n")\n        assert rc == 0 and out.decode().strip().splitlines() == ["42", "5"], (rc, out, err)\n        passed += 1\n\n        # 6. Fail-closed CLI argument errors through ./scripts/gs run\n        rc, _, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--batch", str(probe)], stdin_bytes=b"7 bad\\n")\n        assert rc == 2 and b"invalid decimal i64" in err, (rc, err)\n        rc, _, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--batch", str(probe), "1", "2"])\n        assert rc == 2 and b"do not pass positional args" in err, (rc, err)\n        rc, _, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--fields", "a,,b", str(task_a), "1", "2", "3", "4", "5"])\n        assert rc == 2 and b"empty field name" in err, (rc, err)\n        rc, _, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--fields"])\n        assert rc == 2, (rc, err)\n        rc, _, err, _ = run_cmd([gs_cli, "run", "--bogus-flag", str(probe)])\n        assert rc == 2 and b"unknown option" in err, (rc, err)\n        passed += 1\n\n        # 7. Fail-closed corrupt tc_fp.cache and --verify-toolchain tamper detection\n        cache_file.write_text("v2 deadbeef\\nfoo|1|2\\n", encoding="utf-8")\n        rc, _, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", str(probe), "1", "2"])\n        assert rc != 0 and b"corrupt TC_FP cache" in err, (rc, err)\n        cache_file.unlink()\n        rc, _, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--verify-toolchain", str(probe), "1", "2"])\n        assert rc == 0, (rc, err)\n        tampered = bytearray(orig_atlas)\n        tampered[4] ^= 0x01\n        atlas.write_bytes(bytes(tampered))\n        os.utime(atlas, ns=(orig_stat.st_atime_ns, orig_stat.st_mtime_ns))\n        rc, _, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--verify-toolchain", str(probe), "1", "2"])\n        assert rc != 0 and b"mismatch" in err, (rc, err)\n        atlas.write_bytes(orig_atlas)\n        os.utime(atlas, ns=(orig_stat.st_atime_ns, orig_stat.st_mtime_ns))\n        passed += 1\n\n        # 8. Fail-closed when scripts/gs-run.sh is non-executable\n        os.chmod(root / "scripts" / "gs-run.sh", 0o644)\n        rc, _, err, _ = run_cmd([gs_cli, "run", "--help"])\n        assert rc == 1 and b"GS_UNIFIED_CLI=FAIL" in err, (rc, err)\n        os.chmod(root / "scripts" / "gs-run.sh", 0o755)\n        passed += 1\n\n        # 9. Signed i64 + u64 compatibility + overflow/underflow/empty fail-closed (gs_pack_le.elf + --batch)\n        pack_le = str(root / "selfhost-pure-gs" / "bin" / "gs_pack_le.elf")\n        for s_in, exp_i in [\n            ("0", 0), ("-0", 0), ("1", 1), ("-1", -1), ("-5", -5),\n            ("9223372036854775807", (1 << 63) - 1),\n            ("-9223372036854775808", -(1 << 63)),\n        ]:\n            rc, out, err, _ = run_cmd([pack_le, "i64", s_in])\n            assert rc == 0 and out == struct.pack("<q", exp_i), (s_in, rc, out, err)\n        for bad in ["", "-", "+1", "1a", "9223372036854775808", "-9223372036854775809", "18446744073709551616"]:\n            rc, out, _, _ = run_cmd([pack_le, "i64", bad])\n            assert rc == 1 and out == b"", ("i64 overflow/invalid should fail", bad, rc, out)\n        # Preserve u64 mode including legacy negative two\'s complement (-1) and UINT64_MAX\n        for s_in, exp_u in [("0", 0), ("-1", (1 << 64) - 1), ("-5", (1 << 64) - 5), ("18446744073709551615", (1 << 64) - 1)]:\n            rc, out, err, _ = run_cmd([pack_le, "u64", s_in])\n            assert rc == 0 and out == struct.pack("<Q", exp_u), (s_in, rc, out, err)\n        for bad in ["", "-", "18446744073709551616", "-9223372036854775809"]:\n            rc, out, _, _ = run_cmd([pack_le, "u64", bad])\n            assert rc == 1 and out == b"", ("u64 overflow/invalid should fail", bad, rc, out)\n        # Signed i64 through gs_pack_le.elf | gs_od_read.elf round-trip (proves zero-libc binary codec parity)\n        od_read = str(root / "selfhost-pure-gs" / "bin" / "gs_od_read.elf")\n        for s_in in ["0", "-1", "-5", "9223372036854775807", "-9223372036854775808"]:\n            rc, packed, err, _ = run_cmd([pack_le, "i64", s_in])\n            assert rc == 0, (s_in, rc, err)\n            rc, decoded, err, _ = run_cmd([od_read, "i64"], stdin_bytes=packed)\n            assert rc == 0 and decoded.decode().strip() == s_in, (s_in, rc, decoded, err)\n        # Signed i64 boundary + overflow fail-closed through ./scripts/gs run --no-sandbox --batch\n        rc, out, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--batch", str(probe)], stdin_bytes=b"0 0\\n1000000 23\\n")\n        assert rc == 0 and out.decode().strip().splitlines() == ["0", "1000023"], (rc, out, err)\n        rc, _, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--batch", str(probe)], stdin_bytes=b"-5 0\\n")\n        assert rc != 0 and b"unpack_i64 received empty/short output" in err and b"parameter not set" not in err, (rc, err)\n        rc, _, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--batch", str(probe)], stdin_bytes=b"9223372036854775808 0\\n")\n        assert rc != 0 and b"out-of-range signed i64" in err, (rc, err)\n        rc, _, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--batch", str(probe)], stdin_bytes=b"-9223372036854775809 0\\n")\n        assert rc != 0 and b"out-of-range signed i64" in err, (rc, err)\n        passed += 1\n\n        print(f"GS_CLI_BATCH_ADOPTION_TESTS=PASS checks={passed}/9 cold_ms={cold_ms:.2f} warm_ms={warm_ms:.2f} speedup={cold_ms/max(warm_ms,0.01):.2f}x")\n        return 0\n    finally:\n        shutil.rmtree(tmp, ignore_errors=True)\n\n\nif __name__ == "__main__":\n    sys.exit(main())\n', 'scripts/test-gs-cli-batch-adoption.py', 'exec'), _ns)
    finally:
        _sys.argv = _old_argv
    raise SystemExit(0)

if __name__ == "__main__":
    sys.exit(main())
