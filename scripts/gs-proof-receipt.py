#!/usr/bin/env python3
"""Minimal CLI emitter & fail-closed verifier for PRC1 proof-carrying diff receipts.

Compiles `std/proof_receipt.gs` with a generated harness into a temporary
`/tmp/gs_prc_cli_<pid>/` directory (always removed in `finally:`), verifies
zero-libc ELF64 properties (`INTERP=0 DYN_SEC=0 NEEDED=0`), executes the
compiled binary under `env={}`, and emits or fail-closed verifies a `PRC1`
receipt JSON bound to a Git commit and its diff SHA-256.
"""

import argparse
import hashlib
import json
import os
import shutil
import struct
import subprocess
import sys

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DRIVER = next(
    (
        c for c in (
            os.path.join(REPO, ".gs-cache", "cas", "gs_driver_p3.elf"),
            os.path.join(REPO, "selfhost-pure-gs", "bin", "gs_driver_p3.elf"),
        )
        if os.path.isfile(c) and os.access(c, os.X_OK)
    ),
    os.path.join(REPO, "scripts", "gs-selfhost-compile.sh"),
)
STD_PRC = os.path.join(REPO, "std", "proof_receipt.gs")

PRC_MAGIC = 1347568433  # ASCII "PRC1"
PRC_VERSION = 1

ERR_NAMES = {
    0: "ok",
    1: "bad_magic",
    2: "bad_version",
    3: "law_code",
    4: "machine_code",
    5: "effect_mask",
    6: "mutation_pct",
    7: "witness_tag",
    8: "sig_tag",
}


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sha256_file(path: str) -> str:
    with open(path, "rb") as f:
        return sha256_bytes(f.read())


def derive_sig_tag(witness_tag: int, commit_sha: str, diff_sha256: str) -> int:
    digest = hashlib.sha256(f"PRC1:{witness_tag}:{commit_sha}:{diff_sha256}".encode("utf-8")).digest()
    val = int.from_bytes(digest[:4], "big") & 0x7FFFFFFF
    return 1 if val == 0 else val


def git_commit_info(commit_ref: str) -> tuple[str, str]:
    rev = subprocess.run(
        ["git", "rev-parse", "--verify", f"{commit_ref}^{{commit}}"],
        cwd=REPO,
        capture_output=True,
        text=True,
        timeout=15,
    )
    if rev.returncode != 0:
        raise RuntimeError(f"invalid git commit {commit_ref!r}: {rev.stderr.strip()}")
    commit_sha = rev.stdout.strip()
    diff = subprocess.run(
        ["git", "diff-tree", "--no-commit-id", "--numstat", "-r", commit_sha],
        cwd=REPO,
        capture_output=True,
        timeout=15,
    )
    if diff.returncode != 0:
        raise RuntimeError(f"git diff-tree failed for {commit_sha}: {diff.stderr.decode(errors='replace').strip()}")
    return commit_sha, sha256_bytes(diff.stdout)


def inspect_elf_static(elf_path: str) -> tuple[int, int, int]:
    with open(elf_path, "rb") as f:
        data = f.read()
    if data[:4] != b"\x7fELF" or data[4] != 2:
        raise AssertionError(f"Not an ELF64 binary: {elf_path}")
    e_phoff = struct.unpack_from("<Q", data, 32)[0]
    e_shoff = struct.unpack_from("<Q", data, 40)[0]
    e_phentsize, e_phnum, e_shentsize, e_shnum = struct.unpack_from("<HHHH", data, 54)
    PT_INTERP, PT_DYNAMIC, SHT_DYNAMIC, DT_NEEDED = 3, 2, 6, 1
    interp = dyn_ph = dyn_sec = needed = 0
    for i in range(e_phnum):
        p_type = struct.unpack_from("<I", data, e_phoff + i * e_phentsize)[0]
        if p_type == PT_INTERP:
            interp += 1
        elif p_type == PT_DYNAMIC:
            dyn_ph += 1
    for i in range(e_shnum):
        off = e_shoff + i * e_shentsize
        if struct.unpack_from("<I", data, off + 4)[0] == SHT_DYNAMIC:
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


def _gs_int(val: int) -> str:
    return f"(0 - {-val})" if val < 0 else str(val)


def compile_and_run_prc(harness_main_body: str, tmpdir: str, tag: str) -> tuple[int, int, str]:
    with open(STD_PRC, "r", encoding="utf-8") as f:
        std_src = f.read()
    src_path = os.path.join(tmpdir, f"prc_{tag}.gs")
    elf_path = os.path.join(tmpdir, f"prc_{tag}.elf")
    with open(src_path, "w", encoding="utf-8") as f:
        f.write(std_src)
        f.write("\n")
        f.write(f"fn main(x:int) -> int =\n{harness_main_body}\n")

    if DRIVER.endswith(".sh"):
        cmd = [
            "bash",
            DRIVER,
            src_path,
            elf_path,
            "--no-isolate",
            "--regions",
            "0",
            "--scalars",
            "0",
        ]
    else:
        cmd = [
            DRIVER,
            "--det-compile",
            src_path,
            elf_path,
            "--no-isolate",
            "--regions",
            "0",
            "--scalars",
            "0",
        ]
    comp = subprocess.run(cmd, cwd=REPO, capture_output=True, text=True, timeout=30)
    if comp.returncode != 0:
        raise RuntimeError(f"det-compile failed ({comp.returncode}): {(comp.stdout + comp.stderr).strip()}")

    interp, dyn_sec, needed = inspect_elf_static(elf_path)
    if interp != 0 or dyn_sec != 0 or needed != 0:
        raise RuntimeError(f"non-zero-libc ELF64: INTERP={interp} DYN_SEC={dyn_sec} NEEDED={needed}")

    with open(elf_path, "rb") as f:
        elf_bytes = f.read()

    run = subprocess.run(
        [elf_path],
        input=struct.pack("<q", 0),
        env={},
        capture_output=True,
        timeout=10,
    )
    if run.returncode != 0 or len(run.stdout) != 8:
        raise RuntimeError(f"compiled PRC1 runner failed: rc={run.returncode} out_len={len(run.stdout)}")
    result = struct.unpack("<q", run.stdout)[0]
    return result, len(elf_bytes), sha256_bytes(elf_bytes)


def emit_receipt(
    commit_ref: str,
    law_code: int,
    machine_code: int,
    allowed_mask: int,
    used_mask: int,
    caught: int,
    total: int,
) -> dict:
    commit_sha, diff_sha = git_commit_info(commit_ref)
    std_sha = sha256_file(STD_PRC)
    tmpdir = f"/tmp/gs_prc_cli_{os.getpid()}"
    os.makedirs(tmpdir, exist_ok=True)
    try:
        witness_body = (
            f"  prc_compute_tag({_gs_int(law_code)}, {_gs_int(machine_code)}, "
            f"{_gs_int(used_mask)}, {_gs_int(caught)}, {_gs_int(total)});"
        )
        witness_tag, elf_len, elf_sha = compile_and_run_prc(witness_body, tmpdir, "tag")
        sig_tag = derive_sig_tag(witness_tag, commit_sha, diff_sha)

        verify_body = (
            f"  let h = prc_verify_header({_gs_int(PRC_MAGIC)}, {_gs_int(PRC_VERSION)}, "
            f"{_gs_int(law_code)}, {_gs_int(machine_code)}, {_gs_int(allowed_mask)}, {_gs_int(used_mask)}) in\n"
            f"  let w = prc_witness_valid({_gs_int(witness_tag)}, {_gs_int(witness_tag)}) in\n"
            f"  let s = prc_sig_valid({_gs_int(sig_tag)}, {_gs_int(sig_tag)}) in\n"
            f"  let p = prc_verify_proof({_gs_int(caught)}, {_gs_int(total)}, w, s) in\n"
            f"  prc_verify_all(h, p);"
        )
        rc, _, _ = compile_and_run_prc(verify_body, tmpdir, "emit_chk")
        if rc != 0:
            raise RuntimeError(f"PRC1 emit check failed: rc={rc} reason={ERR_NAMES.get(rc, 'unknown')}")

        pct = round((caught * 100.0) / total, 2) if total > 0 else 0.0
        return {
            "format": "PRC1",
            "magic": PRC_MAGIC,
            "version": PRC_VERSION,
            "commit": commit_sha,
            "diff_sha256": diff_sha,
            "std_sha256": std_sha,
            "law_code": law_code,
            "machine_code": machine_code,
            "allowed_mask": allowed_mask,
            "used_mask": used_mask,
            "mutation": {
                "caught": caught,
                "total": total,
                "pct": pct,
            },
            "witness_tag": witness_tag,
            "sig_tag": sig_tag,
            "elf_bytes": elf_len,
            "elf_sha256": elf_sha,
            "status": "OK",
        }
    finally:
        shutil.rmtree(tmpdir, ignore_errors=True)


def verify_receipt(receipt: dict, check_std_sha: bool = True) -> int:
    magic = int(receipt.get("magic", 0))
    ver = int(receipt.get("version", 0))
    law_code = int(receipt.get("law_code", 0))
    machine_code = int(receipt.get("machine_code", 0))
    allowed_mask = int(receipt.get("allowed_mask", -1))
    used_mask = int(receipt.get("used_mask", -1))
    mut = receipt.get("mutation", {})
    caught = int(mut.get("caught", -1))
    total = int(mut.get("total", 0))
    actual_wit = int(receipt.get("witness_tag", 0))
    actual_sig = int(receipt.get("sig_tag", 0))
    commit_sha = str(receipt.get("commit", ""))
    diff_sha = str(receipt.get("diff_sha256", ""))

    if receipt.get("format") != "PRC1":
        return 1
    if check_std_sha and receipt.get("std_sha256") != sha256_file(STD_PRC):
        return 8

    tmpdir = f"/tmp/gs_prc_cli_{os.getpid()}"
    os.makedirs(tmpdir, exist_ok=True)
    try:
        tag_body = (
            f"  prc_compute_tag({_gs_int(law_code)}, {_gs_int(machine_code)}, "
            f"{_gs_int(used_mask)}, {_gs_int(caught)}, {_gs_int(total)});"
        )
        expected_wit, _, _ = compile_and_run_prc(tag_body, tmpdir, "vtag")
        expected_sig = derive_sig_tag(expected_wit, commit_sha, diff_sha)

        verify_body = (
            f"  let h = prc_verify_header({_gs_int(magic)}, {_gs_int(ver)}, "
            f"{_gs_int(law_code)}, {_gs_int(machine_code)}, {_gs_int(allowed_mask)}, {_gs_int(used_mask)}) in\n"
            f"  let w = prc_witness_valid({_gs_int(expected_wit)}, {_gs_int(actual_wit)}) in\n"
            f"  let s = prc_sig_valid({_gs_int(actual_sig)}, {_gs_int(expected_sig)}) in\n"
            f"  let p = prc_verify_proof({_gs_int(caught)}, {_gs_int(total)}, w, s) in\n"
            f"  prc_verify_all(h, p);"
        )
        rc, _, _ = compile_and_run_prc(verify_body, tmpdir, "vchk")
        return rc
    finally:
        shutil.rmtree(tmpdir, ignore_errors=True)


def run_self_test() -> int:
    passed = 0
    base = emit_receipt("HEAD", law_code=10, machine_code=20, allowed_mask=7, used_mask=3, caught=100, total=100)
    rc = verify_receipt(base)
    if rc != 0:
        print(f"FAIL valid receipt returned rc={rc}")
        return 1
    passed += 1

    cases = [
        ("bad_magic", lambda r: r.__setitem__("magic", 123456), 1),
        ("bad_version", lambda r: r.__setitem__("version", 2), 2),
        ("law_code", lambda r: r.__setitem__("law_code", 0), 3),
        ("machine_code", lambda r: r.__setitem__("machine_code", 1000), 4),
        ("effect_mask", lambda r: r.__setitem__("used_mask", 8), 5),
        ("mutation_pct", lambda r: r["mutation"].__setitem__("caught", 95), 6),
        ("witness_tag", lambda r: r.__setitem__("witness_tag", r["witness_tag"] + 1), 7),
        ("sig_tag", lambda r: r.__setitem__("sig_tag", r["sig_tag"] + 1), 8),
        ("diff_sha_tamper", lambda r: r.__setitem__("diff_sha256", "0" * 64), 8),
    ]
    for name, mutate, expected_rc in cases:
        r = json.loads(json.dumps(base))
        mutate(r)
        got = verify_receipt(r)
        if got != expected_rc:
            print(f"FAIL case={name} expected_rc={expected_rc} got_rc={got}")
            return 1
        passed += 1

    print(
        f"PRC1_SELFTEST_OK pass={passed} fail=0 "
        f"commit={base['commit'][:12]} elf_bytes={base['elf_bytes']} elf_sha12={base['elf_sha256'][:12]} "
        f"witness_tag={base['witness_tag']} sig_tag={base['sig_tag']}"
    )
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(description="PRC1 pure-GS proof receipt CLI emitter & fail-closed verifier")
    ap.add_argument("--self-test", action="store_true", help="Run emit+verify and fail-closed tamper self-test")
    ap.add_argument("--emit", action="store_true", help="Emit a PRC1 receipt JSON for a git commit")
    ap.add_argument("--verify", metavar="PATH", help="Fail-closed verify a PRC1 receipt JSON file")
    ap.add_argument("--commit", default="HEAD", help="Git commit ref (default: HEAD)")
    ap.add_argument("--law", type=int, default=1, help="Law code 1..999 (default: 1)")
    ap.add_argument("--machine", type=int, default=1, help="Machine code 1..999 (default: 1)")
    ap.add_argument("--allowed-mask", type=int, default=7, help="Allowed effect bitmask (default: 7)")
    ap.add_argument("--used-mask", type=int, default=1, help="Used effect bitmask (default: 1)")
    ap.add_argument("--caught", type=int, default=100, help="Caught mutants count (default: 100)")
    ap.add_argument("--total", type=int, default=100, help="Total mutants count (default: 100)")
    ap.add_argument("--out", metavar="PATH", help="Optional output file for --emit JSON")
    args = ap.parse_args()

    if args.self_test:
        return run_self_test()

    if args.verify:
        with open(args.verify, "r", encoding="utf-8") as f:
            receipt = json.load(f)
        rc = verify_receipt(receipt)
        if rc == 0:
            print(f"PRC1_VERIFY_OK commit={str(receipt.get('commit', ''))[:12]} witness_tag={receipt.get('witness_tag')}")
            return 0
        print(f"PRC1_VERIFY_FAIL rc={rc} reason={ERR_NAMES.get(rc, 'unknown')}", file=sys.stderr)
        return rc

    if args.emit:
        receipt = emit_receipt(
            args.commit,
            args.law,
            args.machine,
            args.allowed_mask,
            args.used_mask,
            args.caught,
            args.total,
        )
        payload = json.dumps(receipt, indent=2) + "\n"
        if args.out:
            with open(args.out, "w", encoding="utf-8") as f:
                f.write(payload)
        else:
            sys.stdout.write(payload)
        return 0

    ap.print_help()
    return 2


# --- merged scripts/test-phase4-prc1-replay.py (--selftest-phase4-prc1-replay) ---
if '--selftest-phase4-prc1-replay' in __import__('sys').argv[1:]:
    import sys as _sys
    _old_argv = _sys.argv[:]
    _sys.argv = [_old_argv[0]] + [a for a in _old_argv[1:] if a != '--selftest-phase4-prc1-replay']
    _ns = {'__name__': '__main__', '__file__': 'scripts/gs-proof-receipt.py'}
    try:
        exec(compile('#!/usr/bin/env python3\n"""Phase 4 PRC1 deterministic replay, fail-closed tamper, and git/std binding test.\n\nVerifies `scripts/gs-proof-receipt.py`:\n  1. Deterministic PRC1 emission across two clean runs (`witness_tag`, `sig_tag`,\n     `std_sha256`, `diff_sha256`, `elf_sha12`) plus CLI `--emit`/`--verify` round-trip.\n  2. Fail-closed tamper rejection: mutated `commit`, `diff_sha256`, `std_sha256`,\n     `witness_tag`, `sig_tag`, missing required fields, corrupted JSON, and\n     valid JSON with an extra unexpected trailing byte.\n  3. Multi-state Git commit / `std/proof_receipt.gs` binding checks.\n\nAll temporary files live in `/tmp/gs_prc1_replay_<pid>/` and are removed in `finally:`.\n"""\n\nimport copy\nimport hashlib\nimport importlib.util\nimport json\nimport os\nimport shutil\nimport subprocess\nimport sys\n\nREPO = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))\nPRC_SCRIPT = os.path.join(REPO, "scripts", "gs-proof-receipt.py")\nSTD_PRC = os.path.join(REPO, "std", "proof_receipt.gs")\n\n\ndef load_prc_module():\n    spec = importlib.util.spec_from_file_location("gs_proof_receipt", PRC_SCRIPT)\n    if spec is None or spec.loader is None:\n        raise RuntimeError(f"failed to load module spec from {PRC_SCRIPT}")\n    mod = importlib.util.module_from_spec(spec)\n    spec.loader.exec_module(mod)\n    return mod\n\n\ndef sha256_file(path: str) -> str:\n    with open(path, "rb") as f:\n        return hashlib.sha256(f.read()).hexdigest()\n\n\ndef run_cli_verify(path: str) -> subprocess.CompletedProcess:\n    return subprocess.run(\n        [sys.executable, PRC_SCRIPT, "--verify", path],\n        cwd=REPO,\n        capture_output=True,\n        text=True,\n        timeout=30,\n    )\n\n\ndef main() -> int:\n    prc = load_prc_module()\n    tmpdir = f"/tmp/gs_prc1_replay_{os.getpid()}"\n    cli_tmpdir = f"/tmp/gs_prc_cli_{os.getpid()}"\n    os.makedirs(tmpdir, exist_ok=True)\n    passed = 0\n    failed = 0\n\n    def check(name: str, ok: bool, detail: str = "") -> None:\n        nonlocal passed, failed\n        if ok:\n            passed += 1\n        else:\n            failed += 1\n            print(f"FAIL {name}: {detail}", file=sys.stderr)\n\n    try:\n        # 1. Deterministic PRC1 receipt emission across two clean runs\n        r1 = prc.emit_receipt("HEAD", law_code=10, machine_code=20, allowed_mask=7, used_mask=3, caught=100, total=100)\n        r2 = prc.emit_receipt("HEAD", law_code=10, machine_code=20, allowed_mask=7, used_mask=3, caught=100, total=100)\n\n        for field in ("witness_tag", "sig_tag", "std_sha256", "diff_sha256", "commit", "elf_bytes"):\n            check(f"det_match_{field}", r1[field] == r2[field], f"{r1[field]!r} != {r2[field]!r}")\n        check("det_match_elf_sha12", r1["elf_sha256"][:12] == r2["elf_sha256"][:12],\n              f"{r1[\'elf_sha256\'][:12]} != {r2[\'elf_sha256\'][:12]}")\n\n        rc_r1 = prc.verify_receipt(r1)\n        check("verify_clean_r1", rc_r1 == 0, f"rc={rc_r1}")\n\n        # Boundary & exact-witness coverage for std/proof_receipt.gs (closes M75..M80)\n        def _ref_prc_tag(law, mach, used, caught, total):\n            h = 1347568433\n            for v in (law, mach, used, caught, total):\n                h = ((h ^ v) * 16777619) & 2147483647\n            return 1 if h == 0 else h\n        exp_wit = _ref_prc_tag(10, 20, 3, 100, 100)\n        check("exact_witness_tag", r1["witness_tag"] == exp_wit, f"exp={exp_wit} got={r1[\'witness_tag\']}")\n        for bname, kw, exp_rc in (\n            ("reject_law_zero", dict(law_code=0, machine_code=20, allowed_mask=7, used_mask=3, caught=100, total=100), 3),\n            ("reject_machine_zero", dict(law_code=10, machine_code=0, allowed_mask=7, used_mask=3, caught=100, total=100), 4),\n            ("reject_effect_overflow", dict(law_code=10, machine_code=20, allowed_mask=3, used_mask=7, caught=100, total=100), 5),\n            ("reject_strict_95pct", dict(law_code=10, machine_code=20, allowed_mask=7, used_mask=3, caught=95, total=100), 6),\n        ):\n            try:\n                rb = prc.emit_receipt("HEAD", **kw)\n                got_rc = prc.verify_receipt(rb)\n            except RuntimeError as exc:\n                got_rc = int(str(exc).split("rc=")[1].split()[0]) if "rc=" in str(exc) else -1\n            check(bname, got_rc == exp_rc, f"exp={exp_rc} got={got_rc}")\n\n        # CLI --emit / --verify round-trip\n        cli_out = os.path.join(tmpdir, "head_receipt.json")\n        em = subprocess.run(\n            [sys.executable, PRC_SCRIPT, "--emit", "--commit", "HEAD",\n             "--law", "10", "--machine", "20", "--allowed-mask", "7",\n             "--used-mask", "3", "--caught", "100", "--total", "100", "--out", cli_out],\n            cwd=REPO, capture_output=True, text=True, timeout=30,\n        )\n        check("cli_emit_ok", em.returncode == 0 and os.path.isfile(cli_out),\n              f"rc={em.returncode} err={em.stderr.strip()}")\n        vr = run_cli_verify(cli_out)\n        check("cli_verify_ok", vr.returncode == 0 and "PRC1_VERIFY_OK" in vr.stdout,\n              f"rc={vr.returncode} out={vr.stdout.strip()} err={vr.stderr.strip()}")\n\n        # 2. Fail-closed tamper rejection\n        flipped_commit = r1["commit"][:-1] + ("0" if r1["commit"][-1] != "0" else "1")\n        tamper_cases = [\n            ("tamper_commit", lambda r: r.__setitem__("commit", flipped_commit), 8),\n            ("tamper_diff_sha256", lambda r: r.__setitem__("diff_sha256", "f" * 64), 8),\n            ("tamper_std_sha256", lambda r: r.__setitem__("std_sha256", "a" * 64), 8),\n            ("tamper_witness_tag", lambda r: r.__setitem__("witness_tag", r["witness_tag"] + 1), 7),\n            ("tamper_sig_tag", lambda r: r.__setitem__("sig_tag", r["sig_tag"] + 1), 8),\n        ]\n        for name, mutate, expected_rc in tamper_cases:\n            bad = copy.deepcopy(r1)\n            mutate(bad)\n            got = prc.verify_receipt(bad)\n            check(name, got == expected_rc, f"expected={expected_rc} got={got}")\n\n        # Missing required fields (each must fail closed)\n        for req_field in ("format", "magic", "version", "commit", "diff_sha256", "std_sha256", "witness_tag", "sig_tag", "mutation"):\n            bad = copy.deepcopy(r1)\n            del bad[req_field]\n            got = prc.verify_receipt(bad)\n            check(f"missing_field_{req_field}", got != 0, f"unexpectedly accepted rc={got}")\n\n        # Corrupted JSON file\n        corrupt_path = os.path.join(tmpdir, "corrupt.json")\n        with open(corrupt_path, "wb") as f:\n            f.write(b"{not valid json!!!")\n        vc = run_cli_verify(corrupt_path)\n        check("corrupted_json_rejected", vc.returncode != 0, f"rc={vc.returncode}")\n\n        # Extra unexpected trailing byte after valid JSON\n        trailing_path = os.path.join(tmpdir, "trailing.json")\n        with open(cli_out, "rb") as f:\n            raw_json = f.read()\n        with open(trailing_path, "wb") as f:\n            f.write(raw_json + b"X")\n        vt = run_cli_verify(trailing_path)\n        check("trailing_byte_rejected", vt.returncode != 0, f"rc={vt.returncode}")\n\n        # 3. Multi-state git commit / std binding checks\n        live_std_sha = sha256_file(STD_PRC)\n        check("std_sha_matches_live", r1["std_sha256"] == live_std_sha,\n              f"{r1[\'std_sha256\']} != {live_std_sha}")\n\n        repo_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))\n        has_prev = subprocess.run(\n            ["git", "rev-parse", "--verify", "--quiet", "HEAD~1"],\n            cwd=repo_root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,\n        ).returncode == 0\n        if has_prev:\n            r_prev = prc.emit_receipt("HEAD~1", law_code=10, machine_code=20, allowed_mask=7, used_mask=3, caught=100, total=100)\n            prev_label = r_prev["commit"][:12]\n            check("verify_prev_commit_ok", prc.verify_receipt(r_prev) == 0, "HEAD~1 receipt failed verify")\n            check("distinct_commit_sha", r1["commit"] != r_prev["commit"], "HEAD and HEAD~1 SHAs matched")\n            check("distinct_sig_tag_across_commits", r1["sig_tag"] != r_prev["sig_tag"],\n                  f"sig_tag collision {r1[\'sig_tag\']}")\n\n            # Cross-bind HEAD~1 commit onto HEAD receipt -> fail-closed\n            cross = copy.deepcopy(r1)\n            cross["commit"] = r_prev["commit"]\n            rc_cross = prc.verify_receipt(cross)\n            check("cross_commit_binding_rejected", rc_cross == 8, f"expected=8 got={rc_cross}")\n        else:\n            prev_label = "shallow"\n            print("SKIP: HEAD~1 unavailable in shallow clone; skipping prev-commit replay check", file=sys.stderr)\n\n        # Check check_std_sha flag enforcement\n        bad_std = copy.deepcopy(r1)\n        bad_std["std_sha256"] = "0" * 64\n        check("std_sha_enforced_fail_closed", prc.verify_receipt(bad_std, check_std_sha=True) == 8,\n              "bad std_sha256 was not rejected")\n\n        if failed != 0:\n            print(f"PRC1_REPLAY_FAIL pass={passed} fail={failed}", file=sys.stderr)\n            return 1\n\n        print(\n            f"PRC1_REPLAY_OK pass={passed} fail=0 "\n            f"commit={r1[\'commit\'][:12]} prev={prev_label} "\n            f"elf_sha12={r1[\'elf_sha256\'][:12]} witness_tag={r1[\'witness_tag\']} "\n            f"sig_tag={r1[\'sig_tag\']} std_sha12={live_std_sha[:12]}"\n        )\n        return 0\n    finally:\n        shutil.rmtree(tmpdir, ignore_errors=True)\n        shutil.rmtree(cli_tmpdir, ignore_errors=True)\n\n\nif __name__ == "__main__":\n    raise SystemExit(main())\n', 'scripts/test-phase4-prc1-replay.py', 'exec'), _ns)
    finally:
        _sys.argv = _old_argv
    raise SystemExit(0)

if __name__ == "__main__":
    raise SystemExit(main())
