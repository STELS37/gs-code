#!/usr/bin/env python3
import hashlib
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_reaction_policy_json.elf")


def run(*args):
    p = subprocess.run([ELF, *args], capture_output=True, text=True, env={"PATH": ""}, timeout=10)
    return p.returncode, p.stdout.strip()


def main():
    p_ok = 0
    cases = [
        (["--selftest"], 0, "SELFTEST_OK=6/6"),
        (['{"disabled":true}', "👍"], 0, "0"),
        (['{"disabled":false}', "👍"], 0, "1"),
        (['{"disabled":""}', "👍"], 0, "1"),
        (['{"disabled":"yes"}', "👍"], 0, "0"),
        (['{"disabled":0}', "👍"], 0, "1"),
        (['{"disabled":1}', "👍"], 0, "0"),
        (['{"disabled":true,"disabled":false}', "👍"], 0, "1"),
        (['{"allowed":["👍","❤️"]}', "👍"], 0, "1"),
        (['{"allowed":["👍","❤️"]}', "🔥"], 0, "0"),
        (['{"allowed":["\\uD83D\\uDC4D"]}', "👍"], 0, "1"),
        (['{"allowed":[]}', "👍"], 0, "0"),
        (['{"allowed":"bad"}', "👍"], 0, "1"),
        (["{broken", "👍"], 0, "1"),
        (["[]", "👍"], 0, "1"),
    ]
    for args, erc, eout in cases:
        rc, out = run(*args)
        assert rc == erc and out == eout, (args, rc, out, erc, eout)
        p_ok += 1

    neg_ok = 0
    for args, erc in [([], 2), (["onlyone"], 2), (["a", "b", "c"], 2)]:
        rc, _ = run(*args)
        assert rc == erc, (args, rc, erc)
        neg_ok += 1

    files = ["build.sh", "gs_greenchat_reaction_policy_json.c", "gs_greenchat_reaction_policy_json.elf", "verify_reaction_policy_json_parity.py"]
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
    print(f"REACTION_JSON size={os.path.getsize(ELF)} PARITY_OK={p_ok} NEG_OK={neg_ok} SHA256SUMS={len(files)}/{len(files)} INTERP={interp} DYN_SEC={dyn_sec} NEEDED={needed}")


if __name__ == "__main__":
    sys.exit(main())
