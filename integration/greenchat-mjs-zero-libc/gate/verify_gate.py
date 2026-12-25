#!/usr/bin/env python3
import json, os, shutil, subprocess, tempfile

DIR = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(DIR)
GATE = os.path.join(DIR, "greenchat_mjs_suite_gate.elf")

def run(*args):
    return subprocess.run([GATE, *args], env={"PATH": ""}, capture_output=True, text=True)

def main():
    passed = 0
    # 1. selftest
    r = run("--selftest")
    assert r.returncode == 0 and "GATE_SELFTEST_OK=1/1" in r.stdout, r.stdout + r.stderr
    passed += 1

    # 2. positive verify on real root
    r = run("--verify")
    assert r.returncode == 0, r.stdout + r.stderr
    j = json.loads(r.stdout.strip().splitlines()[-1])
    assert j == {"status": "PASS", "passed": 4, "total": 4, "sha_entries": 16, "interp": 0, "dyn_sec": 0}, j
    passed += 1

    # 3. missing args
    assert run().returncode == 2; passed += 1
    # 4. bogus flag
    assert run("--bogus").returncode == 2; passed += 1
    # 5. extra arg on verify
    assert run("--verify", "--extra").returncode == 2; passed += 1

    # 6. missing SHA256SUMS fail-closed
    with tempfile.TemporaryDirectory() as td:
        for i in range(1, 5):
            shutil.copytree(os.path.join(ROOT, f"batch0{i}"), os.path.join(td, f"batch0{i}"))
        os.remove(os.path.join(td, "batch01", "SHA256SUMS"))
        r = run("--verify", "--root", td)
        assert r.returncode == 1 and "missing_sha256sums" in r.stdout, r.stdout
        passed += 1

    # 7. tampered ELF fail-closed
    with tempfile.TemporaryDirectory() as td:
        for i in range(1, 5):
            shutil.copytree(os.path.join(ROOT, f"batch0{i}"), os.path.join(td, f"batch0{i}"))
        elfp = os.path.join(td, "batch02", "gs_greenchat_mjs_capital_risk_gates.elf")
        with open(elfp, "ab") as f: f.write(b"\x00")
        r = run("--verify", "--root", td)
        assert r.returncode == 1 and "sha256_mismatch" in r.stdout, r.stdout
        passed += 1

    # 8. non-executable ELF fail-closed (updated hash in SHA256SUMS)
    with tempfile.TemporaryDirectory() as td:
        for i in range(1, 5):
            shutil.copytree(os.path.join(ROOT, f"batch0{i}"), os.path.join(td, f"batch0{i}"))
        os.chmod(os.path.join(td, "batch03", "gs_greenchat_mjs_dex_spot_costs.elf"), 0o644)
        r = run("--verify", "--root", td)
        assert r.returncode == 1 and "elf_not_executable" in r.stdout, r.stdout
        passed += 1

    # 9. empty root fails closed
    with tempfile.TemporaryDirectory() as td:
        r = run("--verify", "--root", td)
        assert r.returncode == 1 and '"passed":0' in r.stdout, r.stdout
        passed += 1

    print(f"GATE_VERIFY {passed}/9 PASS")

if __name__ == "__main__":
    main()
