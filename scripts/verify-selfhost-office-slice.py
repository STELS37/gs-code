#!/usr/bin/env python3
"""Reproducible 2-generation self-host bootstrap & Office calculation slice verifier.

1. Verifies bootstrap/gs-seed.x86_64.elf matches bootstrap/gs-seed.sha256 and
   passes --check-elf64 and --verify-stack.
2. Runs 2 independent isolated seed -> gen1 -> gen2 bootstrap builds inside /tmp/
   (never modifying selfhost-pure-gs/gen/, always cleaned up in finally:),
   comparing all 5 stage SHA-256 digests across both runs AND against on-disk
   selfhost-pure-gs/gen/.
3. Compiles an unseen pure-GS Office calculation slice (outside git, in /tmp/)
   twice with --det-compile, verifies bit-exact determinism, zero-libc ELF64
   format, executes it under env={}, checks test vectors, and verifies a PRC1
   proof receipt with scripts/gs-proof-receipt.py (including fail-closed tamper).
"""

import hashlib
import json
import os
import re
import shutil
import struct
import subprocess
import sys
import tempfile

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SEED = os.path.join(REPO, "bootstrap", "gs-seed.x86_64.elf")
SEED_SHA_FILE = os.path.join(REPO, "bootstrap", "gs-seed.sha256")
GEN_DIR = os.path.join(REPO, "selfhost-pure-gs", "gen")
SRC_DIR = os.path.join(REPO, "selfhost-pure-gs", "src")
PRC_CLI = os.path.join(REPO, "scripts", "gs-proof-receipt.py")

STAGES = [
    "native-source-inventory-builder-linux.elf",
    "native-source-inventory-resolver-linux.elf",
    "native-record-projector-linux.elf",
    "native-record-emitter-linux.elf",
    "native-record-elf-linker-linux.elf",
]

OFFICE_SLICE_GS = """\
import std/math
fn app_main(units:int, unit_cents:int, tier:int, late_days:int) -> int =
  let qty = std_clamp(units, 1, 10000) in
  let price = std_clamp(unit_cents, 1, 1000000) in
  let gross = qty * price in
  let disc_pct = tier >= 3 ? 15 : (tier == 2 ? 10 : (tier == 1 ? 5 : 0)) in
  let net = gross - (gross * disc_pct) / 100 in
  let days = std_clamp(late_days, 0, 30) in
  let penalty = (net * std_clamp(days * 2, 0, 20)) / 100 in
  std_clamp(net - penalty, 0, 2000000000);
"""


def sha256_file(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def expected_office_slice(units: int, unit_cents: int, tier: int, late_days: int) -> int:
    clamp = lambda x, lo, hi: max(lo, min(hi, x))
    qty = clamp(units, 1, 10000)
    price = clamp(unit_cents, 1, 1000000)
    gross = qty * price
    disc_pct = 15 if tier >= 3 else (10 if tier == 2 else (5 if tier == 1 else 0))
    net = gross - (gross * disc_pct) // 100
    days = clamp(late_days, 0, 30)
    penalty = (net * clamp(days * 2, 0, 20)) // 100
    return clamp(net - penalty, 0, 2000000000)


def run_bootstrap_once(tmp_root: str, tag: str) -> dict:
    copy_gen = os.path.join(tmp_root, f"seed_gen_{tag}")
    shutil.copytree(GEN_DIR, copy_gen)
    r = subprocess.run(
        [SEED, "--bootstrap", copy_gen],
        cwd=REPO,
        capture_output=True,
        text=True,
        timeout=120,
        env={},
    )
    if r.returncode != 0:
        raise RuntimeError(f"bootstrap run {tag} failed rc={r.returncode}: {r.stderr.strip()}")
    parsed = {}
    for line in r.stdout.splitlines():
        m = re.match(r"^FIXED_POINT_OK\s+(\S+)\s+(\d+)B\s+sha256=([0-9a-f]{64})$", line.strip())
        if m:
            parsed[m.group(1)] = {"bytes": int(m.group(2)), "sha256": m.group(3)}
    if len(parsed) != 5:
        raise RuntimeError(f"bootstrap run {tag}: expected 5 FIXED_POINT_OK lines, got {len(parsed)}")
    return {"stdout": r.stdout.strip(), "stages": parsed}


def main() -> int:
    seed_sha = sha256_file(SEED)
    seed_expected = open(SEED_SHA_FILE, "r", encoding="utf-8").read().strip().split()[0]
    if seed_sha != seed_expected:
        print(f"FAIL: seed sha mismatch got={seed_sha} expected={seed_expected}", file=sys.stderr)
        return 1

    chk = subprocess.run([SEED, "--check-elf64", SEED], capture_output=True, text=True, env={})
    if chk.returncode != 0 or "ELF64_ZERO_LIBC=PASS" not in chk.stdout:
        print(f"FAIL: seed check-elf64 failed: {chk.stdout} {chk.stderr}", file=sys.stderr)
        return 1

    vstack = subprocess.run([SEED, "--verify-stack", "--json"], cwd=REPO, capture_output=True, text=True, env={})
    if vstack.returncode != 0:
        print(f"FAIL: verify-stack failed: {vstack.stdout} {vstack.stderr}", file=sys.stderr)
        return 1
    vstack_json = json.loads(vstack.stdout.strip())

    # On-disk baseline hashes
    disk_gen = {}
    for name in STAGES:
        p = os.path.join(GEN_DIR, name)
        disk_gen[name] = {"bytes": os.path.getsize(p), "sha256": sha256_file(p)}

    # Key dependency manifest (pure-GS sources)
    dep_files = sorted(
        f for f in os.listdir(SRC_DIR) if f.endswith(".gs")
    )
    dep_manifest = {
        f"selfhost-pure-gs/src/{f}": {
            "bytes": os.path.getsize(os.path.join(SRC_DIR, f)),
            "sha256": sha256_file(os.path.join(SRC_DIR, f)),
        }
        for f in dep_files
    }

    tmp_root = tempfile.mkdtemp(prefix="gs_selfhost_office_")
    try:
        run1 = run_bootstrap_once(tmp_root, "r1")
        run2 = run_bootstrap_once(tmp_root, "r2")

        cross_run_ok = True
        disk_mismatches = []
        stage_table = []
        for name in STAGES:
            r1 = run1["stages"][name]
            r2 = run2["stages"][name]
            dk = disk_gen[name]
            same_r1_r2 = (r1["sha256"] == r2["sha256"] and r1["bytes"] == r2["bytes"])
            same_disk = (r1["sha256"] == dk["sha256"] and r1["bytes"] == dk["bytes"])
            if not same_r1_r2:
                cross_run_ok = False
            if not same_disk:
                disk_mismatches.append(name)
            stage_table.append({
                "stage": name,
                "bytes": r1["bytes"],
                "run1_sha256": r1["sha256"],
                "run2_sha256": r2["sha256"],
                "disk_sha256": dk["sha256"],
                "r1_eq_r2": same_r1_r2,
                "r1_eq_disk": same_disk,
            })

        # Compile unseen Office calculation slice twice with --det-compile
        slice_src = os.path.join(tmp_root, "office_invoice_sla.gs")
        with open(slice_src, "w", encoding="utf-8") as f:
            f.write(OFFICE_SLICE_GS)
        out1 = os.path.join(tmp_root, "office_invoice_sla_1.elf")
        out2 = os.path.join(tmp_root, "office_invoice_sla_2.elf")
        for outp in (out1, out2):
            cr = subprocess.run(
                [
                    SEED, "--det-compile", slice_src, outp,
                    "--ordinal", "-1", "--regions", "0",
                    "--scalars", "4", "--bool-mask", "0", "--scalar-result",
                ],
                cwd=REPO,
                capture_output=True,
                text=True,
                timeout=60,
                env={},
            )
            if cr.returncode != 0:
                raise RuntimeError(f"office slice compile failed: {cr.stdout} {cr.stderr}")

        s1_sha, s2_sha = sha256_file(out1), sha256_file(out2)
        slice_det_ok = (s1_sha == s2_sha)

        chk_slice = subprocess.run([SEED, "--check-elf64", out1], capture_output=True, text=True, env={})
        slice_zero_libc = (chk_slice.returncode == 0 and "ELF64_ZERO_LIBC=PASS" in chk_slice.stdout)

        # Execute Office slice test vectors under env={}
        vectors = [
            (10, 1000, 0, 0),    # gross=10000, disc=0, pen=0 -> 10000
            (10, 1000, 2, 0),    # gross=10000, disc=10%, net=9000 -> 9000
            (25, 400, 3, 5),     # gross=10000, disc=15%, net=8500, pen=10% -> 7650
            (100, 500, 1, 20),   # gross=50000, disc=5%, net=47500, pen=20% (capped) -> 38000
            (0, 0, 9, 99),       # clamped qty=1, price=1, tier>=3 -> 1
        ]
        vec_pass = 0
        vec_details = []
        for a, b, c, d in vectors:
            er = subprocess.run([out1], input=struct.pack("<4q", a, b, c, d), capture_output=True, env={})
            exp = expected_office_slice(a, b, c, d)
            got = struct.unpack("<q", er.stdout)[0] if len(er.stdout) == 8 else None
            ok = (er.returncode == 0 and got == exp)
            if ok:
                vec_pass += 1
            vec_details.append({"args": [a, b, c, d], "expected": exp, "got": got, "rc": er.returncode, "ok": ok})

        # Independent certificate checker: PRC1 emit + verify + fail-closed self-test
        prc_st = subprocess.run(
            [sys.executable, PRC_CLI, "--self-test"],
            cwd=REPO,
            capture_output=True,
            text=True,
            timeout=120,
        )
        prc_pass = (prc_st.returncode == 0)

        report = {
            "seed_path": "bootstrap/gs-seed.x86_64.elf",
            "seed_bytes": os.path.getsize(SEED),
            "seed_sha256": seed_sha,
            "verify_stack": vstack_json,
            "dep_gs_count": len(dep_manifest),
            "cross_run_r1_eq_r2": cross_run_ok,
            "disk_mismatches": disk_mismatches,
            "stages": stage_table,
            "office_slice": {
                "bytes": os.path.getsize(out1),
                "run1_sha256": s1_sha,
                "run2_sha256": s2_sha,
                "deterministic": slice_det_ok,
                "zero_libc": slice_zero_libc,
                "vectors_passed": vec_pass,
                "vectors_total": len(vectors),
                "vectors": vec_details,
            },
            "prc1_selftest_ok": prc_pass,
            "prc1_selftest_stdout": prc_st.stdout.strip(),
            "prc1_selftest_stderr": prc_st.stderr.strip(),
        }
        print(json.dumps(report, indent=2))
        ok_all = (
            cross_run_ok
            and slice_det_ok
            and slice_zero_libc
            and vec_pass == len(vectors)
            and prc_pass
        )
        return 0 if ok_all else 2
    finally:
        shutil.rmtree(tmp_root, ignore_errors=True)


if __name__ == "__main__":
    raise SystemExit(main())
