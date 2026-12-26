#!/usr/bin/env python3
"""Correctness, invalidation, fail-closed corruption, and --batch tests for scripts/gs-run.sh TC_FP cache."""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
GS_RUN_SRC = REPO / "scripts" / "gs-run.sh"

PROBE_GS = "fn add2(a: int, b: int) -> int = a + b;\n"
TASK_A_GS = """fn task_a_invoice(qty: int, unit_price: int, discount_bp: int, tax_bp: int, credit_limit: int, out_op: int) -> int =
  ((qty < 0) || (unit_price < 0) || (discount_bp < 0) || (discount_bp > 10000) || (tax_bp < 0) || (tax_bp > 5000) || (credit_limit < 0)) ?
    ((out_op == 0) ? 101 : 0) :
  let subtotal = qty * unit_price in
  let disc_amt = (subtotal * discount_bp) / 10000 in
  let net = subtotal - disc_amt in
  let tax = (net * tax_bp) / 10000 in
  let total = net + tax in
  (total > credit_limit) ?
    ((out_op == 0) ? 102 : ((out_op == 1) ? total : ((out_op == 2) ? credit_limit : ((out_op == 3) ? tax : disc_amt)))) :
  let rem = credit_limit - total in
  (out_op == 0) ? 0 :
  (out_op == 1) ? total :
  (out_op == 2) ? rem :
  (out_op == 3) ? tax :
  (out_op == 4) ? disc_amt : 101;
"""


def run_cmd(args, env=None, stdin_bytes=None):
    t0 = time.perf_counter()
    p = subprocess.run(args, env=env, input=stdin_bytes, capture_output=True)
    return p.returncode, p.stdout, p.stderr, (time.perf_counter() - t0) * 1000.0


def build_isolated_root(tmp: Path) -> Path:
    root = tmp / "repo"
    (root / "scripts").mkdir(parents=True)
    (root / "selfhost-pure-gs" / "bin").mkdir(parents=True)
    (root / "selfhost-pure-gs" / "gen").mkdir(parents=True)
    (root / "apps" / "pure-gs").mkdir(parents=True)
    (root / ".gs-cache").mkdir(parents=True)
    shutil.copy2(GS_RUN_SRC, root / "scripts" / "gs-run.sh")
    os.chmod(root / "scripts" / "gs-run.sh", 0o755)
    # Symlink helper ELFs; COPY the hashed toolchain files so we can safely mutate them.
    real_bin = REPO / "selfhost-pure-gs" / "bin"
    for f in real_bin.iterdir():
        if f.name == "gs_launcher_p2.elf":
            shutil.copy2(f, root / "selfhost-pure-gs" / "bin" / f.name)
        elif f.is_file():
            os.symlink(f, root / "selfhost-pure-gs" / "bin" / f.name)
    real_gen = REPO / "selfhost-pure-gs" / "gen"
    for f in real_gen.iterdir():
        if f.is_file():
            shutil.copy2(f, root / "selfhost-pure-gs" / "gen" / f.name)
    # Stage Landlock-capable bootstrap/gs-seed.x86_64.elf so default sandboxed runs exercise real Landlock.
    boot_dir = root / "bootstrap"
    boot_dir.mkdir(parents=True, exist_ok=True)
    seed_dst = boot_dir / "gs-seed.x86_64.elf"
    seed_src = REPO / "bootstrap" / "gs-seed.x86_64.elf"
    use_disk_seed = False
    if seed_src.is_file() and os.access(seed_src, os.X_OK):
        p_probe = subprocess.run([str(seed_src), "--sandbox-landlock", "--probe"], capture_output=True)
        use_disk_seed = (p_probe.returncode == 0)
    if use_disk_seed:
        os.symlink(seed_src, seed_dst)
    else:
        blob = subprocess.check_output(["git", "-C", str(REPO), "show", "origin/main:bootstrap/gs-seed.x86_64.elf"])
        seed_dst.write_bytes(blob)
        os.chmod(seed_dst, 0o755)
    return root


def read_cache_fp(cache_file: Path) -> str:
    lines = cache_file.read_text(encoding="utf-8").splitlines()
    assert len(lines) >= 2, f"cache too short: {lines}"
    assert lines[0].startswith("v1 "), f"bad header: {lines[0]}"
    return lines[0][3:].strip()


def main() -> int:
    tmp = Path(tempfile.mkdtemp(prefix="gs_tcfp_test_"))
    passed = 0
    try:
        root = build_isolated_root(tmp)
        gs_run = str(root / "scripts" / "gs-run.sh")
        cache_file = root / ".gs-cache" / "tc_fp.cache"
        probe = tmp / "probe.gs"
        probe.write_text(PROBE_GS, encoding="utf-8")
        task_a = tmp / "task_a.gs"
        task_a.write_text(TASK_A_GS, encoding="utf-8")
        atlas = root / "selfhost-pure-gs" / "gen" / "native-record-instruction-atlas.s32"
        orig_atlas = atlas.read_bytes()
        orig_stat = atlas.stat()

        # 1. Cold run populates tc_fp.cache
        rc, out, err, cold_ms = run_cmd(["sh", gs_run, str(probe), "7", "5"])
        assert rc == 0 and out.decode().strip() == "12", (rc, out, err)
        assert cache_file.exists(), "tc_fp.cache was not created"
        fp0 = read_cache_fp(cache_file)
        assert len(fp0) == 64 and all(c in "0123456789abcdef" for c in fp0), fp0
        passed += 1

        # 2. Warm run hits cache and is dramatically faster than cold SHA-256
        rc, out, err, warm_ms = run_cmd(["sh", gs_run, str(probe), "10", "20"])
        assert rc == 0 and out.decode().strip() == "30", (rc, out, err)
        assert read_cache_fp(cache_file) == fp0
        assert warm_ms < cold_ms * 0.5, f"expected warm ({warm_ms:.1f}ms) << cold ({cold_ms:.1f}ms)"
        passed += 1

        # 3. Byte + mtime change invalidates cache immediately
        mut = bytearray(orig_atlas)
        mut[0] ^= 0xFF
        atlas.write_bytes(bytes(mut))
        os.utime(atlas, ns=(orig_stat.st_atime_ns, orig_stat.st_mtime_ns + 1_000_000_000))
        rc, out, err, _ = run_cmd(["sh", gs_run, "--list"])
        assert rc == 0, (rc, out, err)
        fp1 = read_cache_fp(cache_file)
        assert fp1 != fp0, f"cache failed to invalidate on byte+mtime change: {fp1} == {fp0}"
        passed += 1

        # 4. Restore byte & mtime -> returns to fp0
        atlas.write_bytes(orig_atlas)
        os.utime(atlas, ns=(orig_stat.st_atime_ns, orig_stat.st_mtime_ns))
        rc, out, err, _ = run_cmd(["sh", gs_run, "--list"])
        assert rc == 0, (rc, out, err)
        fp_restored = read_cache_fp(cache_file)
        assert fp_restored == fp0, f"expected restored fp0={fp0}, got {fp_restored}"
        passed += 1

        # 5. Size change WITH EXACT SAME mtime_ns invalidates cache immediately
        atlas.write_bytes(orig_atlas + b"\x00")
        os.utime(atlas, ns=(orig_stat.st_atime_ns, orig_stat.st_mtime_ns))
        rc, out, err, _ = run_cmd(["sh", gs_run, "--list"])
        assert rc == 0, (rc, out, err)
        fp2 = read_cache_fp(cache_file)
        assert fp2 != fp0, f"cache failed to invalidate on size-only change: {fp2} == {fp0}"
        passed += 1

        # 6. Same-size + same-mtime 1-byte tamper: --verify-toolchain FAILS CLOSED
        atlas.write_bytes(orig_atlas)
        os.utime(atlas, ns=(orig_stat.st_atime_ns, orig_stat.st_mtime_ns))
        # Seed clean cache first
        rc, out, err, _ = run_cmd(["sh", gs_run, "--verify-toolchain", "--list"])
        assert rc == 0, (rc, out, err)
        assert read_cache_fp(cache_file) == fp0
        # Now flip 1 byte and restore exact mtime_ns
        tampered = bytearray(orig_atlas)
        tampered[4] ^= 0x01
        atlas.write_bytes(bytes(tampered))
        os.utime(atlas, ns=(orig_stat.st_atime_ns, orig_stat.st_mtime_ns))
        rc, out, err, _ = run_cmd(["sh", gs_run, "--verify-toolchain", "--list"])
        assert rc != 0 and b"mismatch" in err, (rc, out, err)
        # Restore atlas
        atlas.write_bytes(orig_atlas)
        os.utime(atlas, ns=(orig_stat.st_atime_ns, orig_stat.st_mtime_ns))
        passed += 1

        # 7. Corrupt cache cases ALL fail closed
        for label, content in [
            ("empty", ""),
            ("bad_version", "v2 " + fp0 + "\nfoo|1|2\n"),
            ("short_hex", "v1 deadbeef\nfoo|1|2\n"),
            ("non_hex", "v1 " + ("z" * 64) + "\nfoo|1|2\n"),
            ("missing_manifest", "v1 " + fp0 + "\n"),
        ]:
            cache_file.write_text(content, encoding="utf-8")
            rc, out, err, _ = run_cmd(["sh", gs_run, str(probe), "1", "2"])
            assert rc != 0 and b"corrupt TC_FP cache" in err, (label, rc, out, err)
        # Remove corrupt cache and ensure clean recovery
        cache_file.unlink()
        rc, out, err, _ = run_cmd(["sh", gs_run, str(probe), "3", "4"])
        assert rc == 0 and out.decode().strip() == "7", (rc, out, err)
        assert read_cache_fp(cache_file) == fp0
        passed += 1

        # 8. --batch mode: plain, --json, --fields, comment/blank skip, error paths
        rc, out, err, _ = run_cmd(
            ["sh", gs_run, "--batch", str(probe)],
            stdin_bytes=b"# header\n\n7 3\n10 20\n100 23\n",
        )
        assert rc == 0 and out.decode().strip().splitlines() == ["10", "30", "123"], (rc, out, err)
        rc, out, err, _ = run_cmd(
            ["sh", gs_run, "--json", "--batch", str(probe)],
            stdin_bytes=b"7 3\n10 20\n",
        )
        assert rc == 0, (rc, out, err)
        rows = [json.loads(ln) for ln in out.decode().strip().splitlines()]
        assert [r["result"] for r in rows] == [10, 30] and all(r["rc"] == 0 for r in rows), rows
        rc, out, err, _ = run_cmd(
            ["sh", gs_run, "--json", "--batch", "--fields", "status,total,remaining_credit,tax,discount_amt", str(task_a)],
            stdin_bytes=b"2 500 1000 1000 2000\n",
        )
        assert rc == 0, (rc, out, err)
        row_a = json.loads(out.decode().strip())
        assert row_a["fields"] == {"status": 0, "total": 990, "remaining_credit": 1010, "tax": 90, "discount_amt": 100}, row_a
        # Invalid batch input fails closed rc=2
        rc, out, err, _ = run_cmd(["sh", gs_run, "--batch", str(probe)], stdin_bytes=b"7 nope\n")
        assert rc == 2 and b"invalid decimal i64" in err, (rc, out, err)
        rc, out, err, _ = run_cmd(["sh", gs_run, "--batch", str(probe), "1", "2"])
        assert rc == 2 and b"do not pass positional args" in err, (rc, out, err)
        passed += 1

        # 9. Explicit --no-sandbox opt-out matches default Landlock output
        rc, out_ns, err_ns, _ = run_cmd(["sh", gs_run, "--no-sandbox", str(probe), "7", "3"])
        assert rc == 0 and out_ns.strip() == b"10", f"no-sandbox failed: rc={rc} out={out_ns!r} err={err_ns!r}"
        passed += 1

        # 10. Negative test: missing SEED_BIN fails closed (does not silently drop to unsandboxed)
        seed_path = root / "bootstrap" / "gs-seed.x86_64.elf"
        seed_saved = tmp / "gs-seed.saved.elf"
        shutil.move(str(seed_path), str(seed_saved))
        try:
            rc, out_m, err_m, _ = run_cmd(["sh", gs_run, str(probe), "7", "3"])
            assert rc == 2, f"missing SEED_BIN should fail rc=2, got rc={rc} out={out_m!r} err={err_m!r}"
            assert b"missing or not executable" in err_m and b"--no-sandbox" in err_m, f"unexpected stderr: {err_m!r}"
            passed += 1

            # 11. Negative/tamper test: stale pre-Landlock SEED_BIN fails closed with actionable guidance
            seed_path.write_text("#!/bin/sh\necho 'ERR: unknown flag: --sandbox-landlock (try --help)' >&2\nexit 2\n", encoding="utf-8")
            os.chmod(seed_path, 0o755)
            rc, out_s, err_s, _ = run_cmd(["sh", gs_run, str(probe), "7", "3"])
            assert rc == 2, f"stale SEED_BIN should fail rc=2, got rc={rc} out={out_s!r} err={err_s!r}"
            assert b"stale/pre-Landlock" in err_s and b"--no-sandbox" in err_s, f"unexpected stderr: {err_s!r}"
            passed += 1
        finally:
            if seed_path.exists() or seed_path.is_symlink():
                seed_path.unlink()
            shutil.move(str(seed_saved), str(seed_path))

        print(f"GS_RUN_TCFP_CACHE_TESTS=PASS checks={passed}/11 cold_ms={cold_ms:.2f} warm_ms={warm_ms:.2f} speedup={cold_ms/max(warm_ms,0.01):.2f}x")
        return 0
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    sys.exit(main())
