#!/usr/bin/env python3
"""Differential parity & fail-closed suite for native_compat_manifest_checker.elf."""
import hashlib
import json
import os
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_compat_manifest_checker.elf")

OVERLAY = [
    "src/selfhost/source-context.gs",
    "src/native-source-context.mjs",
    "src/native-source-context-linux.mjs",
    "test/native-source-context.test.mjs",
    "test/native-source-context-machine.test.mjs",
    "scripts/build-native-source-context.mjs",
    "scripts/native-source-context.mjs",
]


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
    check("neg:bad_paths_argc", run_elf(["--check-paths", "/a", "/b"]).returncode == 1)
    check("neg:bad_overlay_argc", run_elf(["--check-overlay"]).returncode == 1)
    check("neg:bad_manifest_argc", run_elf(["--verify-manifest", "/a"]).returncode == 1)

    # 2. Containment guard (--check-paths)
    r = run_elf(["--check-paths", "/srv/live", "/tmp/cap", "/srv/own"])
    check("paths:valid", r.returncode == 0 and json.loads(r.stdout)["status"] == "PASS")
    r = run_elf(["--check-paths", "/srv/live", "/srv/live2", "/srv/own"])
    check("paths:prefix_sibling_ok", r.returncode == 0)
    r = run_elf(["--check-paths", "/srv/live", "/srv/live", "/srv/own"])
    check("paths:eq_live_reject", r.returncode == 2)
    r = run_elf(["--check-paths", "/srv/live/", "/srv/live/sub", "/srv/own"])
    check("paths:under_live_reject", r.returncode == 2)
    r = run_elf(["--check-paths", "/srv/live", "/srv/own", "/srv/own"])
    check("paths:eq_own_reject", r.returncode == 2)
    r = run_elf(["--check-paths", "/srv/live", "/srv/own/cap", "/srv/own/"])
    check("paths:under_own_reject", r.returncode == 2)

    # 3. Overlay collision guard & manifest verification in temp dir
    with tempfile.TemporaryDirectory(prefix="gs-compat-test-") as td:
        # Clean dir: overlay passes
        r = run_elf(["--check-overlay", td])
        check("overlay:clean", r.returncode == 0 and json.loads(r.stdout)["checked"] == 7)

        # Collide with one overlay path
        p = os.path.join(td, OVERLAY[0])
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p, "wb") as f:
            f.write(b"// collision\n")
        r = run_elf(["--check-overlay", td])
        check("overlay:collide_0", r.returncode == 3 and OVERLAY[0].encode() in r.stderr)
        os.unlink(p)

        # Collide with last overlay path
        p2 = os.path.join(td, OVERLAY[-1])
        os.makedirs(os.path.dirname(p2), exist_ok=True)
        with open(p2, "wb") as f:
            f.write(b"// collision\n")
        r = run_elf(["--check-overlay", td])
        check("overlay:collide_last", r.returncode == 3 and OVERLAY[-1].encode() in r.stderr)
        os.unlink(p2)

        # Build sample files and canonical snapshotIdentity
        sample = {
            "src/a.gs": b"fn a() { return 1 }\n",
            "src/b.gs": b"fn b() { return 2 }\n",
            "src/dir/c.gs": b"x" * 70000,  # > READ_CHUNK (65536) to test streaming SHA-256
        }
        entries = []
        for rel in sorted(sample.keys()):
            fp = os.path.join(td, rel)
            os.makedirs(os.path.dirname(fp), exist_ok=True)
            with open(fp, "wb") as f:
                f.write(sample[rel])
            entries.append([rel, hashlib.sha256(sample[rel]).hexdigest()])

        expected_id = hashlib.sha256(
            json.dumps(entries, separators=(",", ":")).encode("utf-8")
        ).hexdigest()
        manifest_bytes = "".join(f"{k}\t{h}\n" for k, h in entries).encode("utf-8")

        # Verify from stdin
        r = run_elf(["--verify-manifest", td, "-"], stdin_bytes=manifest_bytes)
        check("manifest:stdin:rc", r.returncode == 0, f"err={r.stderr!r}")
        got = json.loads(r.stdout)
        check("manifest:stdin:files", got["files"] == 3)
        check("manifest:stdin:id", got["snapshotIdentity"] == expected_id, f"got={got['snapshotIdentity']} exp={expected_id}")

        # Verify from file
        mpath = os.path.join(td, "manifest.tsv")
        with open(mpath, "wb") as f:
            f.write(manifest_bytes)
        r = run_elf(["--verify-manifest", td, mpath])
        check("manifest:file:rc", r.returncode == 0)
        check("manifest:file:id", json.loads(r.stdout)["snapshotIdentity"] == expected_id)

        # Empty manifest -> valid empty snapshotIdentity == sha256("[]")
        r = run_elf(["--verify-manifest", td, "-"], stdin_bytes=b"")
        check("manifest:empty", r.returncode == 0 and json.loads(r.stdout)["snapshotIdentity"] == hashlib.sha256(b"[]").hexdigest())

        # Unsorted manifest -> reject (4)
        unsorted = "".join(f"{k}\t{h}\n" for k, h in reversed(entries)).encode("utf-8")
        check("neg:unsorted", run_elf(["--verify-manifest", td, "-"], stdin_bytes=unsorted).returncode == 4)

        # Duplicate key -> reject (4)
        dup = (f"{entries[0][0]}\t{entries[0][1]}\n" * 2).encode("utf-8")
        check("neg:duplicate", run_elf(["--verify-manifest", td, "-"], stdin_bytes=dup).returncode == 4)

        # Path traversal -> reject (4)
        trav = f"../etc/passwd\t{'0'*64}\n".encode("utf-8")
        check("neg:traversal", run_elf(["--verify-manifest", td, "-"], stdin_bytes=trav).returncode == 4)

        # Absolute path -> reject (4)
        absp = f"/etc/passwd\t{'0'*64}\n".encode("utf-8")
        check("neg:abspath", run_elf(["--verify-manifest", td, "-"], stdin_bytes=absp).returncode == 4)

        # Malformed hex -> reject (4)
        badhex = b"src/a.gs\tnot-a-sha256\n"
        check("neg:badhex", run_elf(["--verify-manifest", td, "-"], stdin_bytes=badhex).returncode == 4)

        # Missing file -> reject (5)
        miss = f"src/missing.gs\t{'0'*64}\n".encode("utf-8")
        check("neg:missing_file", run_elf(["--verify-manifest", td, "-"], stdin_bytes=miss).returncode == 5)

        # Torn capture (digest drift) -> reject (6)
        with open(os.path.join(td, "src/b.gs"), "wb") as f:
            f.write(b"fn b() { return 999 }\n")
        r = run_elf(["--verify-manifest", td, mpath])
        check("neg:torn_capture", r.returncode == 6 and b"src/b.gs" in r.stderr)

    print(f"COMPAT_PARITY {passed}/{total} PASS")
    sys.exit(0 if passed == total else 1)


if __name__ == "__main__":
    main()
