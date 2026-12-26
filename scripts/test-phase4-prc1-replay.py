#!/usr/bin/env python3
"""Phase 4 PRC1 deterministic replay, fail-closed tamper, and git/std binding test.

Verifies `scripts/gs-proof-receipt.py`:
  1. Deterministic PRC1 emission across two clean runs (`witness_tag`, `sig_tag`,
     `std_sha256`, `diff_sha256`, `elf_sha12`) plus CLI `--emit`/`--verify` round-trip.
  2. Fail-closed tamper rejection: mutated `commit`, `diff_sha256`, `std_sha256`,
     `witness_tag`, `sig_tag`, missing required fields, corrupted JSON, and
     valid JSON with an extra unexpected trailing byte.
  3. Multi-state Git commit / `std/proof_receipt.gs` binding checks.

All temporary files live in `/tmp/gs_prc1_replay_<pid>/` and are removed in `finally:`.
"""

import copy
import hashlib
import importlib.util
import json
import os
import shutil
import subprocess
import sys

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
PRC_SCRIPT = os.path.join(REPO, "scripts", "gs-proof-receipt.py")
STD_PRC = os.path.join(REPO, "std", "proof_receipt.gs")


def load_prc_module():
    spec = importlib.util.spec_from_file_location("gs_proof_receipt", PRC_SCRIPT)
    if spec is None or spec.loader is None:
        raise RuntimeError(f"failed to load module spec from {PRC_SCRIPT}")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def sha256_file(path: str) -> str:
    with open(path, "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()


def run_cli_verify(path: str) -> subprocess.CompletedProcess:
    return subprocess.run(
        [sys.executable, PRC_SCRIPT, "--verify", path],
        cwd=REPO,
        capture_output=True,
        text=True,
        timeout=30,
    )


def main() -> int:
    prc = load_prc_module()
    tmpdir = f"/tmp/gs_prc1_replay_{os.getpid()}"
    cli_tmpdir = f"/tmp/gs_prc_cli_{os.getpid()}"
    os.makedirs(tmpdir, exist_ok=True)
    passed = 0
    failed = 0

    def check(name: str, ok: bool, detail: str = "") -> None:
        nonlocal passed, failed
        if ok:
            passed += 1
        else:
            failed += 1
            print(f"FAIL {name}: {detail}", file=sys.stderr)

    try:
        # 1. Deterministic PRC1 receipt emission across two clean runs
        r1 = prc.emit_receipt("HEAD", law_code=10, machine_code=20, allowed_mask=7, used_mask=3, caught=100, total=100)
        r2 = prc.emit_receipt("HEAD", law_code=10, machine_code=20, allowed_mask=7, used_mask=3, caught=100, total=100)

        for field in ("witness_tag", "sig_tag", "std_sha256", "diff_sha256", "commit", "elf_bytes"):
            check(f"det_match_{field}", r1[field] == r2[field], f"{r1[field]!r} != {r2[field]!r}")
        check("det_match_elf_sha12", r1["elf_sha256"][:12] == r2["elf_sha256"][:12],
              f"{r1['elf_sha256'][:12]} != {r2['elf_sha256'][:12]}")

        rc_r1 = prc.verify_receipt(r1)
        check("verify_clean_r1", rc_r1 == 0, f"rc={rc_r1}")

        # Boundary & exact-witness coverage for std/proof_receipt.gs (closes M75..M80)
        def _ref_prc_tag(law, mach, used, caught, total):
            h = 1347568433
            for v in (law, mach, used, caught, total):
                h = ((h ^ v) * 16777619) & 2147483647
            return 1 if h == 0 else h
        exp_wit = _ref_prc_tag(10, 20, 3, 100, 100)
        check("exact_witness_tag", r1["witness_tag"] == exp_wit, f"exp={exp_wit} got={r1['witness_tag']}")
        for bname, kw, exp_rc in (
            ("reject_law_zero", dict(law_code=0, machine_code=20, allowed_mask=7, used_mask=3, caught=100, total=100), 3),
            ("reject_machine_zero", dict(law_code=10, machine_code=0, allowed_mask=7, used_mask=3, caught=100, total=100), 4),
            ("reject_effect_overflow", dict(law_code=10, machine_code=20, allowed_mask=3, used_mask=7, caught=100, total=100), 5),
            ("reject_strict_95pct", dict(law_code=10, machine_code=20, allowed_mask=7, used_mask=3, caught=95, total=100), 6),
        ):
            try:
                rb = prc.emit_receipt("HEAD", **kw)
                got_rc = prc.verify_receipt(rb)
            except RuntimeError as exc:
                got_rc = int(str(exc).split("rc=")[1].split()[0]) if "rc=" in str(exc) else -1
            check(bname, got_rc == exp_rc, f"exp={exp_rc} got={got_rc}")

        # CLI --emit / --verify round-trip
        cli_out = os.path.join(tmpdir, "head_receipt.json")
        em = subprocess.run(
            [sys.executable, PRC_SCRIPT, "--emit", "--commit", "HEAD",
             "--law", "10", "--machine", "20", "--allowed-mask", "7",
             "--used-mask", "3", "--caught", "100", "--total", "100", "--out", cli_out],
            cwd=REPO, capture_output=True, text=True, timeout=30,
        )
        check("cli_emit_ok", em.returncode == 0 and os.path.isfile(cli_out),
              f"rc={em.returncode} err={em.stderr.strip()}")
        vr = run_cli_verify(cli_out)
        check("cli_verify_ok", vr.returncode == 0 and "PRC1_VERIFY_OK" in vr.stdout,
              f"rc={vr.returncode} out={vr.stdout.strip()} err={vr.stderr.strip()}")

        # 2. Fail-closed tamper rejection
        flipped_commit = r1["commit"][:-1] + ("0" if r1["commit"][-1] != "0" else "1")
        tamper_cases = [
            ("tamper_commit", lambda r: r.__setitem__("commit", flipped_commit), 8),
            ("tamper_diff_sha256", lambda r: r.__setitem__("diff_sha256", "f" * 64), 8),
            ("tamper_std_sha256", lambda r: r.__setitem__("std_sha256", "a" * 64), 8),
            ("tamper_witness_tag", lambda r: r.__setitem__("witness_tag", r["witness_tag"] + 1), 7),
            ("tamper_sig_tag", lambda r: r.__setitem__("sig_tag", r["sig_tag"] + 1), 8),
        ]
        for name, mutate, expected_rc in tamper_cases:
            bad = copy.deepcopy(r1)
            mutate(bad)
            got = prc.verify_receipt(bad)
            check(name, got == expected_rc, f"expected={expected_rc} got={got}")

        # Missing required fields (each must fail closed)
        for req_field in ("format", "magic", "version", "commit", "diff_sha256", "std_sha256", "witness_tag", "sig_tag", "mutation"):
            bad = copy.deepcopy(r1)
            del bad[req_field]
            got = prc.verify_receipt(bad)
            check(f"missing_field_{req_field}", got != 0, f"unexpectedly accepted rc={got}")

        # Corrupted JSON file
        corrupt_path = os.path.join(tmpdir, "corrupt.json")
        with open(corrupt_path, "wb") as f:
            f.write(b"{not valid json!!!")
        vc = run_cli_verify(corrupt_path)
        check("corrupted_json_rejected", vc.returncode != 0, f"rc={vc.returncode}")

        # Extra unexpected trailing byte after valid JSON
        trailing_path = os.path.join(tmpdir, "trailing.json")
        with open(cli_out, "rb") as f:
            raw_json = f.read()
        with open(trailing_path, "wb") as f:
            f.write(raw_json + b"X")
        vt = run_cli_verify(trailing_path)
        check("trailing_byte_rejected", vt.returncode != 0, f"rc={vt.returncode}")

        # 3. Multi-state git commit / std binding checks
        live_std_sha = sha256_file(STD_PRC)
        check("std_sha_matches_live", r1["std_sha256"] == live_std_sha,
              f"{r1['std_sha256']} != {live_std_sha}")

        repo_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        has_prev = subprocess.run(
            ["git", "rev-parse", "--verify", "--quiet", "HEAD~1"],
            cwd=repo_root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        ).returncode == 0
        if has_prev:
            r_prev = prc.emit_receipt("HEAD~1", law_code=10, machine_code=20, allowed_mask=7, used_mask=3, caught=100, total=100)
            prev_label = r_prev["commit"][:12]
            check("verify_prev_commit_ok", prc.verify_receipt(r_prev) == 0, "HEAD~1 receipt failed verify")
            check("distinct_commit_sha", r1["commit"] != r_prev["commit"], "HEAD and HEAD~1 SHAs matched")
            check("distinct_sig_tag_across_commits", r1["sig_tag"] != r_prev["sig_tag"],
                  f"sig_tag collision {r1['sig_tag']}")

            # Cross-bind HEAD~1 commit onto HEAD receipt -> fail-closed
            cross = copy.deepcopy(r1)
            cross["commit"] = r_prev["commit"]
            rc_cross = prc.verify_receipt(cross)
            check("cross_commit_binding_rejected", rc_cross == 8, f"expected=8 got={rc_cross}")
        else:
            prev_label = "shallow"
            print("SKIP: HEAD~1 unavailable in shallow clone; skipping prev-commit replay check", file=sys.stderr)

        # Check check_std_sha flag enforcement
        bad_std = copy.deepcopy(r1)
        bad_std["std_sha256"] = "0" * 64
        check("std_sha_enforced_fail_closed", prc.verify_receipt(bad_std, check_std_sha=True) == 8,
              "bad std_sha256 was not rejected")

        if failed != 0:
            print(f"PRC1_REPLAY_FAIL pass={passed} fail={failed}", file=sys.stderr)
            return 1

        print(
            f"PRC1_REPLAY_OK pass={passed} fail=0 "
            f"commit={r1['commit'][:12]} prev={prev_label} "
            f"elf_sha12={r1['elf_sha256'][:12]} witness_tag={r1['witness_tag']} "
            f"sig_tag={r1['sig_tag']} std_sha12={live_std_sha[:12]}"
        )
        return 0
    finally:
        shutil.rmtree(tmpdir, ignore_errors=True)
        shutil.rmtree(cli_tmpdir, ignore_errors=True)


if __name__ == "__main__":
    raise SystemExit(main())
