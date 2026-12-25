#!/usr/bin/env python3
"""Parity + static ELF verification for batch24/gs_greenchat_wallet_settlement.elf."""
import hashlib
import subprocess
from pathlib import Path

BASE = Path(__file__).resolve().parent
ELF = BASE / "gs_greenchat_wallet_settlement.elf"


def run(args):
    return subprocess.run([str(ELF), *args], env={"PATH": ""}, capture_output=True, text=True, check=False)


def main():
    prog = subprocess.run(["readelf", "-lW", str(ELF)], capture_output=True, text=True, check=True).stdout
    dyn = subprocess.run(["readelf", "-dW", str(ELF)], capture_output=True, text=True, check=True).stdout
    assert "INTERP" not in prog and "There is no dynamic section" in dyn and "(NEEDED)" not in dyn
    assert run(["--selftest"]).returncode == 0

    ok = 0
    neg = 0

    cases = [
        (["wallet-payout", "150000", "5000", "50000", "100000", "5000", "45000"], True),
        (["wallet-payout", "150000", "5000", "50000", "100000", "4999", "45001"], False),
        (["wallet-payout", "150000", "5000", "50000", "100000", "5000", "44999"], False),
        (["wallet-payout", "1500000", "5000", "50000", "1000001", "5000", "494999"], False),
        (["escrow-settle", "1000000", "800000", "50000", "800000", "150000", "50000"], True),
        (["escrow-settle", "1000000", "800000", "50000", "799999", "150001", "50000"], False),
        (["escrow-settle", "1000000", "800000", "50000", "800000", "149999", "50001"], False),
        (["tiered-withdrawal", "1", "5000000", "5000000", "0"], True),
        (["tiered-withdrawal", "1", "5000000", "3999999", "1000001"], False),
        (["tiered-withdrawal", "0", "1000000", "500000", "500000"], True),
        (["tiered-withdrawal", "0", "1000000", "500001", "499999"], False),
    ]
    for args, expect_ok in cases:
        r = run(args)
        assert (r.returncode == 0) == expect_ok, (args, r.returncode, r.stdout)
        if expect_ok:
            ok += 1
        else:
            neg += 1

    tracked = sorted(p.name for p in BASE.iterdir() if p.is_file() and p.name != "SHA256SUMS" and ".mcpbackup." not in p.name)
    lines = [f"{hashlib.sha256((BASE / n).read_bytes()).hexdigest()}  {n}" for n in tracked]
    (BASE / "SHA256SUMS").write_text("\n".join(lines) + "\n", encoding="utf-8")
    chk = subprocess.run(["sha256sum", "-c", "SHA256SUMS"], cwd=BASE, capture_output=True, text=True, check=True)
    sha_ok = sum(1 for l in chk.stdout.splitlines() if l.endswith(": OK"))
    print(f"WALLET_SETTLE size={ELF.stat().st_size} PARITY_OK={ok} NEG_OK={neg} SHA256SUMS={sha_ok}/{len(tracked)} INTERP=0 DYN_SEC=0 NEEDED=0")


if __name__ == "__main__":
    main()
