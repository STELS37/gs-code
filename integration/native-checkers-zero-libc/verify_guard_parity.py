#!/usr/bin/env python3
"""Differential parity & fail-closed suite for native_integration_guard_checker.elf."""
import hashlib
import json
import os
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_integration_guard_checker.elf")


def sha(b: bytes) -> str:
    return hashlib.sha256(b).hexdigest()


def run_elf(args, stdin_bytes=None):
    return subprocess.run(
        [ELF] + args,
        input=stdin_bytes,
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

    # 1. Usage / unknown mode
    check("neg:no_args", run_elf([]).returncode == 1)
    check("neg:unknown_mode", run_elf(["--bogus"]).returncode == 1)
    check("neg:symlink_argc", run_elf(["--check-no-symlink", "/a"]).returncode == 1)
    check("neg:index_argc", run_elf(["--check-index", "/a"]).returncode == 1)
    check("neg:preflight_argc", run_elf(["--preflight", "/a"]).returncode == 1)

    with tempfile.TemporaryDirectory(prefix="gs-guard-test-") as td:
        outside = os.path.join(td, "outside.txt")
        with open(outside, "wb") as f:
            f.write(b"outside-secret")

        dest = os.path.join(td, "dest")
        os.makedirs(os.path.join(dest, "src"), exist_ok=True)

        # 2. --check-no-symlink
        r = run_elf(["--check-no-symlink", dest, "src/absent.gs"])
        check("sym:absent", r.returncode == 0 and json.loads(r.stdout)["exists"] is False)

        reg = os.path.join(dest, "src/ok.gs")
        with open(reg, "wb") as f:
            f.write(b"fn ok() {}\n")
        r = run_elf(["--check-no-symlink", dest, "src/ok.gs"])
        check("sym:regular", r.returncode == 0 and json.loads(r.stdout)["exists"] is True)

        link = os.path.join(dest, "src/evil.gs")
        os.symlink(outside, link)
        check("sym:file_reject", run_elf(["--check-no-symlink", dest, "src/evil.gs"]).returncode == 3)

        symdir = os.path.join(dest, "linkdir")
        os.symlink(td, symdir)
        check("sym:parent_reject", run_elf(["--check-no-symlink", dest, "linkdir/outside.txt"]).returncode == 3)
        check("sym:dir_reject", run_elf(["--check-no-symlink", dest, "src"]).returncode == 3)
        check("sym:traversal_reject", run_elf(["--check-no-symlink", dest, "../outside.txt"]).returncode == 4)
        check("sym:abs_reject", run_elf(["--check-no-symlink", dest, "/etc/passwd"]).returncode == 4)

        # 3. --check-index
        idx = os.path.join(dest, "index")
        idx_bytes = b"foreign-index-must-stay-identical"
        with open(idx, "wb") as f:
            f.write(idx_bytes)
        r = run_elf(["--check-index", idx, sha(idx_bytes)])
        check("idx:match", r.returncode == 0 and json.loads(r.stdout)["sha256"] == sha(idx_bytes))
        check("idx:drift", run_elf(["--check-index", idx, "0" * 64]).returncode == 6)
        check("idx:bad_hex", run_elf(["--check-index", idx, "bad"]).returncode == 4)
        check("idx:missing", run_elf(["--check-index", os.path.join(dest, "nope"), sha(idx_bytes)]).returncode == 5)
        idx_link = os.path.join(dest, "index.lnk")
        os.symlink(idx, idx_link)
        check("idx:symlink_reject", run_elf(["--check-index", idx_link, sha(idx_bytes)]).returncode == 3)

        # 4. --preflight state machine (matches integrate-source.py & check-integration-guard.py)
        base_a = b"baseline-a\n"
        cand_a = b"candidate-a\n"
        cand_b = b"candidate-b\n"
        cand_c = b"new-file-c\n"

        with open(os.path.join(dest, "src/a.mjs"), "wb") as f:
            f.write(base_a)
        with open(os.path.join(dest, "src/b.mjs"), "wb") as f:
            f.write(cand_b)
        # src/c.mjs intentionally absent (baseline=NONE)

        plan = (
            f"src/a.mjs\t{sha(base_a)}\t{sha(cand_a)}\n"
            f"src/b.mjs\t{sha(b'old-b')}\t{sha(cand_b)}\n"
            f"src/c.mjs\tNONE\t{sha(cand_c)}\n"
        ).encode("utf-8")

        r = run_elf(["--preflight", dest, "-"], stdin_bytes=plan)
        check("pf:mixed:rc", r.returncode == 0, f"err={r.stderr!r}")
        got = json.loads(r.stdout)
        check("pf:mixed:counts", got["files"] == 3 and got["apply"] == 2 and got["skip"] == 1, f"got={got}")

        # Idempotent: all match candidate
        with open(os.path.join(dest, "src/a.mjs"), "wb") as f:
            f.write(cand_a)
        with open(os.path.join(dest, "src/c.mjs"), "wb") as f:
            f.write(cand_c)
        r = run_elf(["--preflight", dest, "-"], stdin_bytes=plan)
        got = json.loads(r.stdout)
        check("pf:idempotent", r.returncode == 0 and got["apply"] == 0 and got["skip"] == 3)

        # Concurrent/unclaimed edit -> reject (6)
        with open(os.path.join(dest, "src/a.mjs"), "wb") as f:
            f.write(b"independent-agent-change")
        r = run_elf(["--preflight", dest, "-"], stdin_bytes=plan)
        check("pf:conflict_reject", r.returncode == 6 and b"src/a.mjs" in r.stderr)

        # Symlink target in plan -> reject (3)
        sym_plan = f"src/evil.gs\tNONE\t{sha(b'x')}\n".encode("utf-8")
        check("pf:symlink_reject", run_elf(["--preflight", dest, "-"], stdin_bytes=sym_plan).returncode == 3)

        # Symlink parent in plan -> reject (3)
        psym_plan = f"linkdir/outside.txt\tNONE\t{sha(b'x')}\n".encode("utf-8")
        check("pf:symlink_parent_reject", run_elf(["--preflight", dest, "-"], stdin_bytes=psym_plan).returncode == 3)

        # Traversal in plan -> reject (4)
        trav_plan = f"../escape\tNONE\t{sha(b'x')}\n".encode("utf-8")
        check("pf:traversal_reject", run_elf(["--preflight", dest, "-"], stdin_bytes=trav_plan).returncode == 4)

        # Malformed plan -> reject (4)
        check("pf:malformed", run_elf(["--preflight", dest, "-"], stdin_bytes=b"badline\n").returncode == 4)

        # Empty plan -> valid 0/0/0
        r = run_elf(["--preflight", dest, "-"], stdin_bytes=b"")
        check("pf:empty", r.returncode == 0 and json.loads(r.stdout)["files"] == 0)

    print(f"GUARD_PARITY {passed}/{total} PASS")
    sys.exit(0 if passed == total else 1)


if __name__ == "__main__":
    main()
