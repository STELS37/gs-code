#!/usr/bin/env python3
import hashlib
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_social_content.elf")


def run(*args):
    p = subprocess.run([ELF, *args], capture_output=True, text=True, env={"PATH": ""}, timeout=10)
    return p.returncode, p.stdout.strip()


def main():
    p_ok = 0
    cases = [
        (["--selftest"], 0, "SELFTEST_OK=5/5"),
        (["media", "1", "1", "2", "1", "1", "1080", "1", "1920", "1", "1", "30000", "1", "1"], 0, "1,0"),
        (["media", "0", "1", "1", "1", "1", "800", "1", "600", "0", "0", "0", "0", "0"], 0, "1,0"),
        (["audience", "1", "1", "10", "1", "20", "1", "0", "1"], 0, "1"),
        (["audience", "2", "1", "10", "1", "20", "1", "0", "1"], 0, "0"),
        (["audience", "2", "1", "10", "1", "20", "1", "1", "1"], 0, "1"),
        (["audience", "1", "1", "10", "1", "20", "1", "1", "0"], 0, "0"),
        (["story-ttl", "1", "1000", "1", "87399"], 0, "1,87400,1"),
        (["story-ttl", "1", "1000", "1", "87400"], 0, "1,87400,0"),
    ]
    for args, erc, eout in cases:
        rc, out = run(*args)
        assert rc == erc and out == eout, (args, rc, out, erc, eout)
        p_ok += 1

    neg_ok = 0
    for args, erc, eout in [
        (["media", "1", "2", "2", "1", "1", "1080", "1", "1920", "1", "1", "30000", "1", "1"], 1, "0,1"),
        (["media", "0", "1", "1", "1", "1", "100", "1", "2001", "0", "0", "0", "0", "0"], 1, "0,9"),
        (["media", "1", "1", "2", "1", "1", "1080", "1", "1920", "1", "1", "180001", "1", "1"], 1, "0,15"),
        (["media", "2", "1", "2", "1", "1", "1080", "1", "1920", "1", "1", "60001", "0", "0"], 1, "0,17"),
        ([], 2, "ERR_USAGE"),
        (["bogus"], 2, "ERR_OP"),
    ]:
        rc, out = run(*args)
        assert rc == erc and out == eout, (args, rc, out, erc, eout)
        neg_ok += 1

    files = ["build.sh", "gs_greenchat_social_content.c", "gs_greenchat_social_content.elf", "verify_social_content_parity.py"]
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
    print(f"SOCIAL_CONTENT size={os.path.getsize(ELF)} PARITY_OK={p_ok} NEG_OK={neg_ok} SHA256SUMS={len(files)}/{len(files)} INTERP={interp} DYN_SEC={dyn_sec} NEEDED={needed}")


if __name__ == "__main__":
    sys.exit(main())
