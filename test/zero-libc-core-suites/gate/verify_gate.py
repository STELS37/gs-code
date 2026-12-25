#!/usr/bin/env python3
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "core_tests_suite_gate.elf")
DEFAULT_ROOT = os.path.dirname(HERE)


def run_elf(*args):
    return subprocess.run(
        [ELF, *args],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env={"PATH": ""},
        timeout=30,
    )


def main():
    pos_ok = 0
    neg_ok = 0

    # 1. --selftest
    p = run_elf("--selftest")
    if p.returncode != 0:
        print(f"FAIL selftest rc={p.returncode} err={p.stderr!r}")
        sys.exit(1)
    j = json.loads(p.stdout.decode("utf-8"))
    if not j.get("ok") or j.get("suites") != 29:
        print(f"FAIL selftest json={j}")
        sys.exit(1)
    pos_ok += 1

    # 2. --verify-all (all 29 suites with empty envp)
    p = run_elf("--verify-all", DEFAULT_ROOT)
    if p.returncode != 0:
        print(f"FAIL verify-all rc={p.returncode} out={p.stdout!r} err={p.stderr!r}")
        sys.exit(1)
    j = json.loads(p.stdout.decode("utf-8"))
    if j != {"ok": True, "total": 29, "passed": 29, "failed": 0}:
        print(f"FAIL verify-all json={j}")
        sys.exit(1)
    pos_ok += 1

    # 3. Single-phase spot checks (phase 1, 2, 29)
    for pn in ("1", "2", "29"):
        p = run_elf("--verify-phase", pn, DEFAULT_ROOT)
        if p.returncode != 0:
            print(f"FAIL verify-phase {pn} rc={p.returncode} err={p.stderr!r}")
            sys.exit(1)
        j = json.loads(p.stdout.decode("utf-8"))
        if not j.get("ok"):
            print(f"FAIL verify-phase {pn} json={j}")
            sys.exit(1)
        pos_ok += 1

    # 4. --check-file positive on gate itself
    with open(ELF, "rb") as f:
        elf_sha = hashlib.sha256(f.read()).hexdigest()
    p = run_elf("--check-file", ELF, elf_sha)
    if p.returncode != 0:
        print(f"FAIL check-file self rc={p.returncode} err={p.stderr!r}")
        sys.exit(1)
    pos_ok += 1

    # Negative tests (fail-closed)
    with tempfile.TemporaryDirectory(prefix="gs-core-tests-neg-") as td:
        bad_sha = "0" * 64

        # N1: wrong sha256
        p = run_elf("--check-file", ELF, bad_sha)
        if p.returncode != 3 or b"sha256_mismatch" not in p.stderr:
            print(f"FAIL neg bad_sha rc={p.returncode} err={p.stderr!r}")
            sys.exit(1)
        neg_ok += 1

        # N2: missing file
        p = run_elf("--check-file", os.path.join(td, "nope.elf"), bad_sha)
        if p.returncode != 3 or b"open_failed" not in p.stderr:
            print(f"FAIL neg missing rc={p.returncode} err={p.stderr!r}")
            sys.exit(1)
        neg_ok += 1

        # N3: symlink rejected via O_NOFOLLOW
        sym = os.path.join(td, "sym.elf")
        os.symlink(ELF, sym)
        p = run_elf("--check-file", sym, elf_sha)
        if p.returncode != 3 or b"open_failed" not in p.stderr:
            print(f"FAIL neg symlink rc={p.returncode} err={p.stderr!r}")
            sys.exit(1)
        neg_ok += 1

        # N4: non-executable copy
        noexec = os.path.join(td, "noexec.elf")
        shutil.copyfile(ELF, noexec)
        os.chmod(noexec, 0o644)
        p = run_elf("--check-file", noexec, elf_sha)
        if p.returncode != 3 or b"not_executable" not in p.stderr:
            print(f"FAIL neg noexec rc={p.returncode} err={p.stderr!r}")
            sys.exit(1)
        neg_ok += 1

        # N5: synthetic ELF64 with PT_INTERP rejected
        synth = bytearray(128)
        synth[0:4] = b"\x7fELF"
        synth[4] = 2
        synth[5] = 1
        synth[18] = 62
        synth[32] = 64
        synth[54] = 56
        synth[56] = 1
        synth[64] = 3  # PT_INTERP
        spath = os.path.join(td, "interp.elf")
        with open(spath, "wb") as f:
            f.write(synth)
        os.chmod(spath, 0o755)
        s_sha = hashlib.sha256(bytes(synth)).hexdigest()
        p = run_elf("--check-file", spath, s_sha)
        if p.returncode != 3 or b"elf_header_invalid" not in p.stderr:
            print(f"FAIL neg synth_interp rc={p.returncode} err={p.stderr!r}")
            sys.exit(1)
        neg_ok += 1

        # N6: --verify-all against empty dir fails closed
        p = run_elf("--verify-all", td)
        if p.returncode != 3 or b"open_failed" not in p.stderr:
            print(f"FAIL neg empty_root rc={p.returncode} err={p.stderr!r}")
            sys.exit(1)
        neg_ok += 1

    # N7..N9: bad CLI args fail closed with rc=2
    for bad_args in ((), ("--bogus",), ("--verify-phase", "30")):
        p = run_elf(*bad_args)
        if p.returncode != 2:
            print(f"FAIL neg bad_cli {bad_args} rc={p.returncode}")
            sys.exit(1)
        neg_ok += 1

    print(f"POS_OK={pos_ok} NEG_OK={neg_ok} VERIFY_ALL=29/29")


if __name__ == "__main__":
    main()
