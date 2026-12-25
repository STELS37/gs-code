#!/usr/bin/env python3
import hashlib
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_yield_policy.elf")


def run(*args):
    p = subprocess.run([ELF, *args], capture_output=True, text=True, env={"PATH": ""}, timeout=10)
    return p.returncode, p.stdout.strip()


def main():
    p_ok = 0
    cases = [
        (["--selftest"], 0, "SELFTEST_OK=5/5"),
        (["deployable", "10000", "500", "300", "200", "1500"], 0, "8500"),
        (["deployable", "10000", "2000", "1000", "500", "1000"], 0, "6500"),
        (["target-apr", "400", "200", "100", "50", "900", "1000", "100", "100"], 0, "750"),
        (["target-apr", "400", "200", "100", "50", "600", "1000", "100", "100"], 0, "600"),
        (["settle-user", "10000", "9000", "500", "300", "1000", "1000"], 0, "8300"),
        (["settle-plat", "10000", "9000", "1000", "1000"], 0, "1000"),
        (["borrow-apr", "5000", "8000", "200", "800", "5000", "4000"], 0, "700"),
        (["borrow-apr", "9000", "8000", "200", "800", "5000", "4000"], 0, "3500"),
    ]
    for args, erc, eout in cases:
        rc, out = run(*args)
        assert rc == erc and out == eout, (args, rc, out, erc, eout)
        p_ok += 1

    neg_ok = 0
    for args, erc in [
        ([], 2),
        (["bogus"], 2),
        (["deployable", "-1", "0", "0", "0", "0"], 1),
        (["borrow-apr", "5000", "0", "200", "800", "5000", "4000"], 1),
        (["settle-user", "100", "50", "0", "0", "6000", "5000"], 1),
    ]:
        rc, _ = run(*args)
        assert rc == erc, (args, rc, erc)
        neg_ok += 1

    files = ["build.sh", "gs_greenchat_yield_policy.c", "gs_greenchat_yield_policy.elf", "verify_yield_policy_parity.py"]
    lines = [f"{hashlib.sha256(open(os.path.join(DIR, fn), 'rb').read()).hexdigest()}  {fn}\n" for fn in files]
    open(os.path.join(DIR, "SHA256SUMS"), "w").writelines(lines)
    chk = subprocess.run(["sha256sum", "-c", "SHA256SUMS"], cwd=DIR, capture_output=True, text=True)
    assert chk.returncode == 0, chk.stdout + chk.stderr

    ph = subprocess.run(["readelf", "-l", ELF], capture_output=True, text=True).stdout
    sh = subprocess.run(["readelf", "-S", ELF], capture_output=True, text=True).stdout
    dyn = subprocess.run(["readelf", "-d", ELF], capture_output=True, text=True).stdout
    interp = ph.count("INTERP")
    dyn_sec = sh.count("DYNAMIC")
    needed = dyn.count("NEEDED")
    assert interp == 0 and dyn_sec == 0 and needed == 0
    print(f"YIELD_POLICY size={os.path.getsize(ELF)} PARITY_OK={p_ok} NEG_OK={neg_ok} SHA256SUMS={len(files)}/{len(files)} INTERP={interp} DYN_SEC={dyn_sec} NEEDED={needed}")


if __name__ == "__main__":
    sys.exit(main())
