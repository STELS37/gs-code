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


if __name__ == "__main__":
    raise SystemExit(main())
