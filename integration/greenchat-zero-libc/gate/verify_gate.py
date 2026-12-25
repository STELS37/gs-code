#!/usr/bin/env python3
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile

DIR = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(DIR)
GATE = os.path.join(DIR, "greenchat_suite_gate.elf")


def run_gate(*args):
    proc = subprocess.run([GATE, *args], capture_output=True, text=True, env={"PATH": ""}, timeout=30)
    return proc.returncode, proc.stdout.strip(), proc.stderr.strip()


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while True:
            chunk = f.read(65536)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest()


def make_temp_mirror(td):
    for name in os.listdir(ROOT):
        if name == "gate":
            continue
        src = os.path.join(ROOT, name)
        dst = os.path.join(td, name)
        if os.path.isdir(src):
            os.symlink(src, dst)
        else:
            shutil.copy2(src, dst)


def main():
    passed = 0
    total = 0

    def check(cond, desc):
        nonlocal passed, total
        total += 1
        if cond:
            passed += 1
        else:
            print(f"FAIL: {desc}", file=sys.stderr)

    # 1. Self selftest
    rc, out, err = run_gate("--selftest")
    check(rc == 0 and out == '{"selftest_pass":4,"selftest_total":4}', f"selftest rc={rc} out={out} err={err}")

    # 2. Full 32/32 live gate verification
    rc, out, err = run_gate("--verify")
    data = json.loads(out) if out.startswith("{") else {}
    check(
        rc == 0
        and data.get("status") == "PASS"
        and data.get("passed") == 32
        and data.get("total") == 32
        and data.get("sha_entries") == 128
        and data.get("interp") == 0
        and data.get("dyn_sec") == 0,
        f"verify live rc={rc} out={out} err={err}",
    )

    # 3. Negative: missing root directory
    rc, out, err = run_gate("--verify", "--root", "/nonexistent_greenchat_gate_test_dir")
    check(rc == 1 and '"status":"FAIL"' in out and "missing_sha256sums" in out, f"missing_root rc={rc} out={out}")

    # 4. Negative: missing SHA256SUMS in batch1
    with tempfile.TemporaryDirectory() as td:
        make_temp_mirror(td)
        os.remove(os.path.join(td, "SHA256SUMS"))
        rc, out, err = run_gate("--verify", "--root", td)
        check(rc == 1 and "batch1:missing_sha256sums" in out, f"missing_sha rc={rc} out={out}")

    # 5. Negative: tampered SHA256SUMS hash in batch1
    with tempfile.TemporaryDirectory() as td:
        make_temp_mirror(td)
        sp = os.path.join(td, "SHA256SUMS")
        txt = open(sp).read()
        open(sp, "w").write(("0" * 64) + txt[64:])
        rc, out, err = run_gate("--verify", "--root", td)
        check(rc == 1 and "batch1:sha256_mismatch" in out, f"bad_sha rc={rc} out={out}")

    # 6. Negative: non-executable batch1 ELF
    with tempfile.TemporaryDirectory() as td:
        make_temp_mirror(td)
        ep = os.path.join(td, "gs_greenchat_unread_oracle.elf")
        os.chmod(ep, 0o644)
        rc, out, err = run_gate("--verify", "--root", td)
        check(rc == 1 and "batch1:not_executable" in out, f"non_exec rc={rc} out={out}")

    # 7. Negative: bad ELF magic (with updated valid SHA256SUMS)
    with tempfile.TemporaryDirectory() as td:
        make_temp_mirror(td)
        ep = os.path.join(td, "gs_greenchat_unread_oracle.elf")
        open(ep, "wb").write(b"NOT_AN_ELF_" * 16)
        os.chmod(ep, 0o755)
        h = sha256_file(ep)
        open(os.path.join(td, "SHA256SUMS"), "w").write(f"{h}  gs_greenchat_unread_oracle.elf\n")
        rc, out, err = run_gate("--verify", "--root", td)
        check(rc == 1 and "batch1:bad_elf_magic" in out, f"bad_magic rc={rc} out={out}")

    # 8. Negative: dynamically linked ELF rejected (PT_INTERP)
    with tempfile.TemporaryDirectory() as td:
        make_temp_mirror(td)
        ep = os.path.join(td, "gs_greenchat_unread_oracle.elf")
        shutil.copy2("/bin/true", ep)
        os.chmod(ep, 0o755)
        h = sha256_file(ep)
        open(os.path.join(td, "SHA256SUMS"), "w").write(f"{h}  gs_greenchat_unread_oracle.elf\n")
        rc, out, err = run_gate("--verify", "--root", td)
        check(rc == 1 and "batch1:has_pt_interp" in out, f"dyn_elf rc={rc} out={out}")

    # 9. Negative: target ELF omitted from SHA256SUMS
    with tempfile.TemporaryDirectory() as td:
        make_temp_mirror(td)
        h = sha256_file(os.path.join(td, "build.sh"))
        open(os.path.join(td, "SHA256SUMS"), "w").write(f"{h}  build.sh\n")
        rc, out, err = run_gate("--verify", "--root", td)
        check(rc == 1 and "batch1:target_not_in_sha256sums" in out, f"omit_target rc={rc} out={out}")

    print(f"GATE_VERIFY {passed}/{total} PASS")
    return 0 if passed == total else 1


if __name__ == "__main__":
    sys.exit(main())
