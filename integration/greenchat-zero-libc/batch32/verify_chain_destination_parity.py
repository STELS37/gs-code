#!/usr/bin/env python3
import hashlib
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_chain_destination.elf")


def run(*args):
    p = subprocess.run([ELF, *args], capture_output=True, text=True, env={"PATH": ""}, timeout=10)
    return p.returncode, p.stdout.strip()


def main():
    p_ok = 0
    cases = [
        (["--selftest"], 0, "SELFTEST_OK=3/3"),
        (["eval", "1", "1", "TAddr123", "0", "", "0", "", "0", ""], 0, "1,0,0"),
        (["eval", "1", "1", "TAddr123", "0", "", "0", "", "1", "TAddr123"], 0, "1,0,0"),
        (["eval", "1", "1", "TAddr123", "0", "", "1", "12345", "0", ""], 0, "1,0,1"),
        (["eval", "1", "1", "TAddr123", "1", "memo", "0", "", "1", "qr://x"], 0, "1,0,2"),
        (["eval", "1", "1", "TAddr123", "0", "", "1", "0", "0", ""], 0, "1,0,1"),
    ]
    for args, erc, eout in cases:
        rc, out = run(*args)
        assert rc == erc and out == eout, (args, rc, out, erc, eout)
        p_ok += 1

    neg_ok = 0
    for args, erc, eout in [
        (["eval", "1", "0", "", "0", "", "0", "", "0", ""], 1, "0,2,0"),
        (["eval", "0", "1", "TAddr123", "0", "", "0", "", "0", ""], 1, "0,3,0"),
        (["eval", "1", "1", "TAddr123", "1", "m", "1", "123", "0", ""], 1, "0,6,0"),
        (["eval", "1", "1", "TAddr123", "0", "", "1", "0123", "0", ""], 1, "0,7,0"),
        (["eval", "1", "1", "TAddr123", "0", "", "0", "", "2", ""], 1, "0,8,0"),
    ]:
        rc, out = run(*args)
        assert rc == erc and out == eout, (args, rc, out, erc, eout)
        neg_ok += 1

    files = ["build.sh", "gs_greenchat_chain_destination.c", "gs_greenchat_chain_destination.elf", "verify_chain_destination_parity.py"]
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
    print(f"CHAIN_DEST size={os.path.getsize(ELF)} PARITY_OK={p_ok} NEG_OK={neg_ok} SHA256SUMS={len(files)}/{len(files)} INTERP={interp} DYN_SEC={dyn_sec} NEEDED={needed}")


if __name__ == "__main__":
    sys.exit(main())
