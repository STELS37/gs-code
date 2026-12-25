#!/usr/bin/env python3
import hashlib
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_pow.elf")


def run(*args):
    p = subprocess.run([ELF, *args], capture_output=True, text=True, env={"PATH": ""}, timeout=10)
    return p.returncode, p.stdout.strip()


def lz_sha256(salt: str, nonce: str) -> int:
    d = hashlib.sha256(f"{salt}:{nonce}".encode()).digest()
    n = 0
    for b in d:
        if b == 0:
            n += 8
        else:
            n += 8 - b.bit_length()
            break
    return n


def main():
    p_ok = 0
    rc, out = run("--selftest")
    assert rc == 0 and out == "SELFTEST_OK=4/4", (rc, out)
    p_ok += 1

    salt = "0123456789abcdef"
    for nonce in ["0", "1", "42", "99999", "a" * 40]:
        exp_lz = lz_sha256(salt, nonce)
        for bits in [1, 4, 8]:
            exp_v = 1 if exp_lz >= bits else 0
            rc, out = run("verify", salt, nonce, str(bits))
            assert rc == 0 and out == f"{exp_v},{exp_lz}", (nonce, bits, rc, out, exp_v, exp_lz)
            p_ok += 1

    rc, out = run("solve", salt, "8", "0", "5000")
    assert rc == 0 and out.startswith("1,"), (rc, out)
    _, sn, slz = out.split(",")
    assert int(slz) == lz_sha256(salt, sn) and int(slz) >= 8
    p_ok += 1

    neg_ok = 0
    for args, erc in [
        ([], 2),
        (["bogus"], 2),
        (["verify", "short", "1", "1"], 1),
        (["verify", "0123456789ABCDEF", "1", "1"], 1),
        (["verify", salt, "", "1"], 1),
        (["verify", salt, "1", "0"], 1),
        (["verify", salt, "1", "257"], 1),
    ]:
        rc, _ = run(*args)
        assert rc == erc, (args, rc, erc)
        neg_ok += 1

    files = ["build.sh", "gs_greenchat_pow.c", "gs_greenchat_pow.elf", "verify_pow_parity.py"]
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
    sz = os.path.getsize(ELF)
    print(f"POW size={sz} PARITY_OK={p_ok} NEG_OK={neg_ok} SHA256SUMS={len(files)}/{len(files)} INTERP={interp} DYN_SEC={dyn_sec} NEEDED={needed}")


if __name__ == "__main__":
    sys.exit(main())
