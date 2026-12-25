#!/usr/bin/env python3
"""Acceptance & fail-closed verification suite for native_checkers_suite_gate.elf."""
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_checkers_suite_gate.elf")


def sha(b: bytes) -> str:
    return hashlib.sha256(b).hexdigest()


def run_elf(args):
    return subprocess.run(
        [ELF] + args,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env={"PATH": ""},
    )


def main():
    passed = 0
    total = 0

    def check(name, cond, detail=""):
        nonlocal passed, total
        total += 1
        if cond:
            passed += 1
        else:
            print(f"FAIL: {name} {detail}", file=sys.stderr)

    # 1. Live gate check against integration/native-checkers-zero-libc itself
    r = run_elf([HERE, "--expect-entries", "28", "--expect-elfs", "7"])
    check("live:rc", r.returncode == 0, f"err={r.stderr!r}")
    if r.returncode == 0:
        got = json.loads(r.stdout)
        check("live:json", got == {"status": "PASS", "sha_entries": 28, "elf_count": 7, "interp": 0, "dyn_sec": 0}, f"got={got}")
    else:
        check("live:json", False, "skipped")

    # 2. Fail-closed negative cases in temporary directory
    with tempfile.TemporaryDirectory(prefix="gs-gate-neg-") as td:
        # Missing SHA256SUMS
        check("neg:missing_sums", run_elf([td]).returncode == 1)

        # Empty SHA256SUMS
        sums = os.path.join(td, "SHA256SUMS")
        open(sums, "wb").close()
        check("neg:empty_sums", run_elf([td]).returncode == 1)

        # Malformed line
        with open(sums, "wb") as f:
            f.write(b"not-a-valid-line\n")
        check("neg:malformed", run_elf([td]).returncode == 2)

        # Path traversal
        with open(sums, "wb") as f:
            f.write(f"{'0'*64}  ../escape\n".encode("utf-8"))
        check("neg:traversal", run_elf([td]).returncode == 2)

        # Digest mismatch
        fp = os.path.join(td, "a.txt")
        with open(fp, "wb") as f:
            f.write(b"hello\n")
        with open(sums, "wb") as f:
            f.write(f"{'0'*64}  a.txt\n".encode("utf-8"))
        check("neg:digest_mismatch", run_elf([td]).returncode == 4)

        # Symlink target rejected
        lp = os.path.join(td, "link.txt")
        os.symlink(fp, lp)
        with open(sums, "wb") as f:
            f.write(f"{sha(b'hello\n')}  link.txt\n".encode("utf-8"))
        check("neg:symlink_entry", run_elf([td]).returncode == 3)

        # Dynamic binary (/bin/ls) copied as .elf rejected for PT_INTERP/PT_DYNAMIC
        if os.path.exists("/bin/ls"):
            dyn = os.path.join(td, "bad.elf")
            shutil.copy2("/bin/ls", dyn)
            dh = sha(open(dyn, "rb").read())
            with open(sums, "wb") as f:
                f.write(f"{dh}  bad.elf\n".encode("utf-8"))
            check("neg:dynamic_elf", run_elf([td]).returncode == 5)
        else:
            check("neg:dynamic_elf", True)

        # Valid entry but wrong --expect-entries / --expect-elfs
        with open(sums, "wb") as f:
            f.write(f"{sha(b'hello\n')}  a.txt\n".encode("utf-8"))
        check("neg:expect_entries", run_elf([td, "--expect-entries", "99"]).returncode == 4)
        check("neg:expect_elfs", run_elf([td, "--expect-elfs", "1"]).returncode == 4)

        # Valid minimal passing case
        r = run_elf([td, "--expect-entries", "1", "--expect-elfs", "0"])
        check("pos:minimal", r.returncode == 0 and json.loads(r.stdout)["status"] == "PASS")

    print(f"GATE_VERIFY {passed}/{total} PASS")
    sys.exit(0 if passed == total else 1)


if __name__ == "__main__":
    main()
