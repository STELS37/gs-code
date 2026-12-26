#!/usr/bin/env python3
"""End-to-end integration tests verifying ./scripts/gs run forwards TC_FP cache, --batch, --json, and --fields with parity + fail-closed errors."""
import json
import struct
import os
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
STAGE = Path(os.environ.get("GS_CLI_STAGE", str(REPO)))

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
    (root / "bootstrap" / "stages").mkdir(parents=True)
    (root / "apps" / "pure-gs").mkdir(parents=True)
    (root / ".gs-cache").mkdir(parents=True)
    for name in ("gs", "gs-run.sh"):
        shutil.copy2(STAGE / "scripts" / name, root / "scripts" / name)
        os.chmod(root / "scripts" / name, 0o755)
    seed_src = REPO / "bootstrap" / "gs-seed.x86_64.elf"
    if seed_src.is_file():
        shutil.copy2(seed_src, root / "bootstrap" / "gs-seed.x86_64.elf")
    real_stages = REPO / "bootstrap" / "stages"
    for f in real_stages.iterdir():
        if f.is_file():
            shutil.copy2(f, root / "bootstrap" / "stages" / f.name)
    pure_bin_src = REPO / "selfhost-pure-gs" / "bin"
    pure_bin_dst = root / "selfhost-pure-gs" / "bin"
    pure_bin_dst.mkdir(parents=True, exist_ok=True)
    for bname in ("gs_pack_le.elf", "gs_od_read.elf"):
        bsrc = pure_bin_src / bname
        if bsrc.is_file():
            shutil.copy2(bsrc, pure_bin_dst / bname)
            os.chmod(pure_bin_dst / bname, 0o755)
    return root


def read_cache_fp(cache_file: Path) -> str:
    lines = cache_file.read_text(encoding="utf-8").splitlines()
    assert len(lines) >= 2 and lines[0].startswith("v1 "), f"bad cache: {lines}"
    return lines[0][3:].strip()


def main() -> int:
    tmp = Path(tempfile.mkdtemp(prefix="gs_cli_batch_test_"))
    passed = 0
    try:
        root = build_isolated_root(tmp)
        gs_cli = str(root / "scripts" / "gs")
        cache_file = root / ".gs-cache" / "tc_fp.cache"
        probe = tmp / "probe.gs"
        probe.write_text(PROBE_GS, encoding="utf-8")
        task_a = tmp / "task_a.gs"
        task_a.write_text(TASK_A_GS, encoding="utf-8")
        atlas = root / "bootstrap" / "stages" / "native-record-instruction-atlas.s32"
        orig_atlas = atlas.read_bytes()
        orig_stat = atlas.stat()

        # 1. ./scripts/gs help & run --help document all batch/cache flags
        rc, out, err, _ = run_cmd([gs_cli, "help"])
        assert rc == 0, (rc, out, err)
        txt = out.decode("utf-8")
        for flag in ("--json", "--fields", "--batch", "--verify-toolchain", "--no-sandbox"):
            assert flag in txt, f"missing {flag} in gs help"
        rc, out, err, _ = run_cmd([gs_cli, "run", "--help"])
        assert rc == 0, (rc, out, err)
        rtxt = out.decode("utf-8")
        for flag in ("--json", "--fields", "--batch", "--verify-toolchain", "--no-sandbox"):
            assert flag in rtxt, f"missing {flag} in gs run --help"
        passed += 1

        # 2. Cold -> warm TC_FP cache hit via ./scripts/gs run
        rc, out, err, cold_ms = run_cmd([gs_cli, "run", "--no-sandbox", str(probe), "7", "5"])
        assert rc == 0 and out.decode().strip() == "12", (rc, out, err)
        assert cache_file.exists(), "tc_fp.cache missing after cold gs run"
        fp0 = read_cache_fp(cache_file)
        assert len(fp0) == 64, fp0
        rc, out, err, warm_ms = run_cmd([gs_cli, "run", "--no-sandbox", str(probe), "10", "20"])
        assert rc == 0 and out.decode().strip() == "30", (rc, out, err)
        assert read_cache_fp(cache_file) == fp0
        assert warm_ms < cold_ms, f"expected warm ({warm_ms:.1f}ms) < cold ({cold_ms:.1f}ms)"
        passed += 1

        # 3. Single-call vs --batch parity (plain and --json)
        inputs = [("7", "3"), ("10", "20"), ("100", "23"), ("0", "42")]
        expected = [10, 30, 123, 42]
        for (a, b), exp in zip(inputs, expected):
            rc, out, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--json", str(probe), a, b])
            assert rc == 0, (rc, out, err)
            obj = json.loads(out.decode().strip())
            assert obj["result"] == exp and obj["rc"] == 0, obj
        batch_stdin = ("# comment line\n\n" + "\n".join(f"{a} {b}" for a, b in inputs) + "\n").encode()
        rc, out, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--batch", str(probe)], stdin_bytes=batch_stdin)
        assert rc == 0 and [int(x) for x in out.decode().strip().splitlines()] == expected, (rc, out, err)
        rc, out, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--json", "--batch", str(probe)], stdin_bytes=batch_stdin)
        assert rc == 0, (rc, out, err)
        rows = [json.loads(ln) for ln in out.decode().strip().splitlines()]
        assert [r["result"] for r in rows] == expected and all(r["rc"] == 0 for r in rows), rows
        passed += 1

        # 4. Single-call vs --batch --fields parity (plain and --json) on multi-field task_a.gs
        fields = "status,total,remaining_credit,tax,discount_amt"
        rc, out, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--json", "--fields", fields, str(task_a), "2", "500", "1000", "1000", "2000"])
        assert rc == 0, (rc, out, err)
        single_a = json.loads(out.decode().strip())
        assert single_a["fields"] == {"status": 0, "total": 990, "remaining_credit": 1010, "tax": 90, "discount_amt": 100}, single_a
        batch_a_in = b"2 500 1000 1000 2000\n1 1000 0 0 500\n"
        rc, out, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--json", "--batch", "--fields", fields, str(task_a)], stdin_bytes=batch_a_in)
        assert rc == 0, (rc, out, err)
        b_rows = [json.loads(ln) for ln in out.decode().strip().splitlines()]
        assert len(b_rows) == 2, b_rows
        assert b_rows[0]["fields"] == single_a["fields"], (b_rows[0], single_a)
        assert b_rows[1]["fields"]["status"] == 102 and b_rows[1]["fields"]["total"] == 1000, b_rows[1]
        rc, out, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--batch", "--fields", fields, str(task_a)], stdin_bytes=b"2 500 1000 1000 2000\n")
        assert rc == 0 and out.decode().strip() == "status=0 total=990 remaining_credit=1010 tax=90 discount_amt=100", (rc, out, err)
        passed += 1

        # 5. Direct cached .elf execution parity (single and --batch)
        elfs = sorted((root / ".gs-cache").glob("sh_app_*.elf"))
        assert elfs, "expected cached ELF in .gs-cache"
        # Find probe ELF by verifying add2(11, 31) == 42
        probe_elf = None
        for e in elfs:
            rc, out, _, _ = run_cmd([gs_cli, "run", "--no-sandbox", str(e), "11", "31"])
            if rc == 0 and out.decode().strip() == "42":
                probe_elf = str(e)
                break
        assert probe_elf is not None, "could not locate compiled probe ELF"
        rc, out, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--batch", probe_elf], stdin_bytes=b"11 31\n2 3\n")
        assert rc == 0 and out.decode().strip().splitlines() == ["42", "5"], (rc, out, err)
        passed += 1

        # 6. Fail-closed CLI argument errors through ./scripts/gs run
        rc, _, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--batch", str(probe)], stdin_bytes=b"7 bad\n")
        assert rc == 2 and b"invalid decimal i64" in err, (rc, err)
        rc, _, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--batch", str(probe), "1", "2"])
        assert rc == 2 and b"do not pass positional args" in err, (rc, err)
        rc, _, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--fields", "a,,b", str(task_a), "1", "2", "3", "4", "5"])
        assert rc == 2 and b"empty field name" in err, (rc, err)
        rc, _, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--fields"])
        assert rc == 2, (rc, err)
        rc, _, err, _ = run_cmd([gs_cli, "run", "--bogus-flag", str(probe)])
        assert rc == 2 and b"unknown option" in err, (rc, err)
        passed += 1

        # 7. Fail-closed corrupt tc_fp.cache and --verify-toolchain tamper detection
        cache_file.write_text("v2 deadbeef\nfoo|1|2\n", encoding="utf-8")
        rc, _, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", str(probe), "1", "2"])
        assert rc != 0 and b"corrupt TC_FP cache" in err, (rc, err)
        cache_file.unlink()
        rc, _, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--verify-toolchain", str(probe), "1", "2"])
        assert rc == 0, (rc, err)
        tampered = bytearray(orig_atlas)
        tampered[4] ^= 0x01
        atlas.write_bytes(bytes(tampered))
        os.utime(atlas, ns=(orig_stat.st_atime_ns, orig_stat.st_mtime_ns))
        rc, _, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--verify-toolchain", str(probe), "1", "2"])
        assert rc != 0 and b"mismatch" in err, (rc, err)
        atlas.write_bytes(orig_atlas)
        os.utime(atlas, ns=(orig_stat.st_atime_ns, orig_stat.st_mtime_ns))
        passed += 1

        # 8. Fail-closed when scripts/gs-run.sh is non-executable
        os.chmod(root / "scripts" / "gs-run.sh", 0o644)
        rc, _, err, _ = run_cmd([gs_cli, "run", "--help"])
        assert rc == 1 and b"GS_UNIFIED_CLI=FAIL" in err, (rc, err)
        os.chmod(root / "scripts" / "gs-run.sh", 0o755)
        passed += 1

        # 9. Signed i64 + u64 compatibility + overflow/underflow/empty fail-closed (gs_pack_le.elf + --batch)
        pack_le = str(root / "selfhost-pure-gs" / "bin" / "gs_pack_le.elf")
        for s_in, exp_i in [
            ("0", 0), ("-0", 0), ("1", 1), ("-1", -1), ("-5", -5),
            ("9223372036854775807", (1 << 63) - 1),
            ("-9223372036854775808", -(1 << 63)),
        ]:
            rc, out, err, _ = run_cmd([pack_le, "i64", s_in])
            assert rc == 0 and out == struct.pack("<q", exp_i), (s_in, rc, out, err)
        for bad in ["", "-", "+1", "1a", "9223372036854775808", "-9223372036854775809", "18446744073709551616"]:
            rc, out, _, _ = run_cmd([pack_le, "i64", bad])
            assert rc == 1 and out == b"", ("i64 overflow/invalid should fail", bad, rc, out)
        # Preserve u64 mode including legacy negative two's complement (-1) and UINT64_MAX
        for s_in, exp_u in [("0", 0), ("-1", (1 << 64) - 1), ("-5", (1 << 64) - 5), ("18446744073709551615", (1 << 64) - 1)]:
            rc, out, err, _ = run_cmd([pack_le, "u64", s_in])
            assert rc == 0 and out == struct.pack("<Q", exp_u), (s_in, rc, out, err)
        for bad in ["", "-", "18446744073709551616", "-9223372036854775809"]:
            rc, out, _, _ = run_cmd([pack_le, "u64", bad])
            assert rc == 1 and out == b"", ("u64 overflow/invalid should fail", bad, rc, out)
        # Signed i64 through gs_pack_le.elf | gs_od_read.elf round-trip (proves zero-libc binary codec parity)
        od_read = str(root / "selfhost-pure-gs" / "bin" / "gs_od_read.elf")
        for s_in in ["0", "-1", "-5", "9223372036854775807", "-9223372036854775808"]:
            rc, packed, err, _ = run_cmd([pack_le, "i64", s_in])
            assert rc == 0, (s_in, rc, err)
            rc, decoded, err, _ = run_cmd([od_read, "i64"], stdin_bytes=packed)
            assert rc == 0 and decoded.decode().strip() == s_in, (s_in, rc, decoded, err)
        # Signed i64 boundary + overflow fail-closed through ./scripts/gs run --no-sandbox --batch
        rc, out, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--batch", str(probe)], stdin_bytes=b"0 0\n1000000 23\n")
        assert rc == 0 and out.decode().strip().splitlines() == ["0", "1000023"], (rc, out, err)
        rc, _, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--batch", str(probe)], stdin_bytes=b"-5 0\n")
        assert rc != 0 and b"unpack_i64 received empty/short output" in err and b"parameter not set" not in err, (rc, err)
        rc, _, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--batch", str(probe)], stdin_bytes=b"9223372036854775808 0\n")
        assert rc != 0 and b"out-of-range signed i64" in err, (rc, err)
        rc, _, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--batch", str(probe)], stdin_bytes=b"-9223372036854775809 0\n")
        assert rc != 0 and b"out-of-range signed i64" in err, (rc, err)
        passed += 1

        print(f"GS_CLI_BATCH_ADOPTION_TESTS=PASS checks={passed}/9 cold_ms={cold_ms:.2f} warm_ms={warm_ms:.2f} speedup={cold_ms/max(warm_ms,0.01):.2f}x")
        return 0
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    sys.exit(main())
