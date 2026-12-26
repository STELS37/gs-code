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

if __name__ == "__main__":
    sys.exit(main())
