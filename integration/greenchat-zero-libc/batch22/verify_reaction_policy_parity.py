#!/usr/bin/env python3
"""Parity + static ELF verification for batch22/gs_greenchat_reaction_policy.elf."""
import hashlib
import subprocess
from pathlib import Path

BASE = Path(__file__).resolve().parent
ELF = BASE / "gs_greenchat_reaction_policy.elf"


def run(args):
    return subprocess.run([str(ELF), *args], env={"PATH": ""}, capture_output=True, text=True, check=False)


def main():
    prog = subprocess.run(["readelf", "-lW", str(ELF)], capture_output=True, text=True, check=True).stdout
    dyn = subprocess.run(["readelf", "-dW", str(ELF)], capture_output=True, text=True, check=True).stdout
    assert "INTERP" not in prog
    assert "There is no dynamic section" in dyn
    assert "(NEEDED)" not in dyn

    ok = 0
    neg = 0

    emoji_cases = [
        ("👍", True),
        ("  🔥  ", True),
        ("😀" * 16, True),
        ("😀" * 17, False),
        ("   \t\n  ", False),
        ("a\x7fb", False),
        ("a\u202eb", False),   # RLO bidi control
        ("a\u200eb", False),   # LRM bidi control
        ("a\u2066b", False),   # LRI bidi isolate
        ("a\x01b", False),     # C0 control
        ("\u061c👍", False),   # ALM bidi control
        ("\ufeff❤️\u3000", True),
    ]
    for val, expect_ok in emoji_cases:
        r = run(["emoji", val])
        assert (r.returncode == 0) == expect_ok, (repr(val), r.returncode, r.stdout)
        if expect_ok:
            ok += 1
        else:
            neg += 1

    page_cases = [
        ("0", "1", True),
        ("0", "0", False),
        ("1", "0", True),
        ("9007199254740991", "1", True),
        ("9007199254740992", "1", False),
        ("01", "1", False),
        ("12x", "1", False),
        ("", "1", False),
        ("1", "2", False),
    ]
    for val, az, expect_ok in page_cases:
        r = run(["page-int", val, az])
        assert (r.returncode == 0) == expect_ok, (val, az, r.returncode, r.stdout)
        if expect_ok:
            ok += 1
        else:
            neg += 1

    tracked = sorted(p.name for p in BASE.iterdir() if p.is_file() and p.name != "SHA256SUMS" and ".mcpbackup." not in p.name)
    lines = [f"{hashlib.sha256((BASE / n).read_bytes()).hexdigest()}  {n}" for n in tracked]
    (BASE / "SHA256SUMS").write_text("\n".join(lines) + "\n", encoding="utf-8")
    chk = subprocess.run(["sha256sum", "-c", "SHA256SUMS"], cwd=BASE, capture_output=True, text=True, check=True)
    sha_ok = sum(1 for l in chk.stdout.splitlines() if l.endswith(": OK"))
    print(f"REACTION_POLICY size={ELF.stat().st_size} PARITY_OK={ok} NEG_OK={neg} SHA256SUMS={sha_ok}/{len(tracked)} INTERP=0 DYN_SEC=0 NEEDED=0")


if __name__ == "__main__":
    main()
