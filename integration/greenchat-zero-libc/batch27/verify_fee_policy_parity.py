#!/usr/bin/env python3
import hashlib
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_fee_policy.elf")


def run(*args):
    p = subprocess.run([ELF, *args], capture_output=True, text=True, env={"PATH": ""}, timeout=10)
    return p.returncode, p.stdout.strip()


def main():
    p_ok = 0
    cases = [
        (["--selftest"], 0, "SELFTEST_OK=5/5"),
        (["class", "gcoin"], 0, "1"),
        (["class", "stable"], 0, "2"),
        (["class", "gfiat"], 0, "2"),
        (["class", "demo"], 0, "3"),
        (["class", "eth"], 0, "4"),
        (["markup", "1", "0", "1234"], 0, "5000"),
        (["markup", "3", "0", "1234"], 0, "0"),
        (["markup", "2", "1", "1234"], 0, "0"),
        (["markup", "2", "0", "3500"], 0, "3500"),
        (["wtot", "10000", "5000", "100"], 0, "15000"),
        (["wtot", "10", "5000", "500"], 0, "500"),
        (["split", "1", "15000"], 0, "12500,2500"),
        (["split", "2", "10000"], 0, "8000,2000"),
        (["split", "3", "9999"], 0, "9999,0"),
        (["wsplit", "1", "15001", "5000"], 0, "15001,10001,0,2500,2500"),
        (["wsplit", "3", "5000", "5000"], 0, "5000,0,5000,0,0"),
        (["payable", "0", "250"], 0, "250"),
        (["payable", "1", "250"], 0, "0"),
        (["gcoin-share"], 0, "1666"),
    ]
    for args, erc, eout in cases:
        rc, out = run(*args)
        assert rc == erc and out == eout, f"FAIL {args}: got ({rc},{out!r}) exp ({erc},{eout!r})"
        p_ok += 1

    neg_ok = 0
    neg = [
        ([], 2),
        (["bogus"], 2),
        (["markup", "abc", "0", "1"], 2),
        (["split", "1"], 2),
        (["wsplit", "1", "-5", "5000"], 2),
    ]
    for args, erc in neg:
        rc, _ = run(*args)
        assert rc == erc, f"NEG FAIL {args}: got {rc} exp {erc}"
        neg_ok += 1

    # Write & check SHA256SUMS
    files = ["build.sh", "gs_greenchat_fee_policy.c", "gs_greenchat_fee_policy.elf", "verify_fee_policy_parity.py"]
    lines = []
    for fn in files:
        h = hashlib.sha256(open(os.path.join(DIR, fn), "rb").read()).hexdigest()
        lines.append(f"{h}  {fn}\n")
    open(os.path.join(DIR, "SHA256SUMS"), "w").writelines(lines)
    chk = subprocess.run(["sha256sum", "-c", "SHA256SUMS"], cwd=DIR, capture_output=True, text=True)
    assert chk.returncode == 0, chk.stdout + chk.stderr

    # Zero-libc check
    ph = subprocess.run(["readelf", "-l", ELF], capture_output=True, text=True).stdout
    sh = subprocess.run(["readelf", "-S", ELF], capture_output=True, text=True).stdout
    dyn = subprocess.run(["readelf", "-d", ELF], capture_output=True, text=True).stdout
    interp = ph.count("INTERP")
    dyn_sec = sh.count("DYNAMIC")
    needed = dyn.count("NEEDED")
    assert interp == 0 and dyn_sec == 0 and needed == 0
    sz = os.path.getsize(ELF)
    print(f"FEE_POLICY size={sz} PARITY_OK={p_ok} NEG_OK={neg_ok} SHA256SUMS={len(files)}/{len(files)} INTERP={interp} DYN_SEC={dyn_sec} NEEDED={needed}")


if __name__ == "__main__":
    sys.exit(main())
