#!/usr/bin/env python3
"""Parity + static ELF verification for batch23/gs_greenchat_p2p_merchant_schedule.elf."""
import hashlib
import subprocess
from pathlib import Path

BASE = Path(__file__).resolve().parent
ELF = BASE / "gs_greenchat_p2p_merchant_schedule.elf"


def run(args):
    return subprocess.run([str(ELF), *args], env={"PATH": ""}, capture_output=True, text=True, check=False)


def main():
    prog = subprocess.run(["readelf", "-lW", str(ELF)], capture_output=True, text=True, check=True).stdout
    dyn = subprocess.run(["readelf", "-dW", str(ELF)], capture_output=True, text=True, check=True).stdout
    assert "INTERP" not in prog and "There is no dynamic section" in dyn and "(NEEDED)" not in dyn
    assert run(["--selftest"]).returncode == 0

    ok = 0
    neg = 0

    for tz, expect_ok in [
        ("Europe/Moscow", True), ("America/New_York", True), ("  UTC  ", True),
        ("", False), ("   ", False), ("x" * 81, False), ("+03", False),
        ("-0530", False), ("+03:00", False), ("Etc/GMT+3", False), ("etc/gmt-12", False),
    ]:
        r = run(["tz", tz])
        assert (r.returncode == 0) == expect_ok, (tz, r.returncode, r.stdout)
        if expect_ok:
            ok += 1
        else:
            neg += 1

    sched_cases = [
        (["eval", "1", "1", "600", "1:540:1080"], 0, "open_window"),
        (["eval", "1", "1", "539", "1:540:1080"], 0, "closed_window"),
        (["eval", "1", "1", "1080", "1:540:1080"], 0, "closed_window"),
        (["eval", "0", "1", "600"], 0, "schedule_off"),
        (["eval", "1", "1", "600"], 1, "invalid_policy"),
        (["eval", "1", "1", "600", "1:540:600", "1:590:700"], 1, "invalid_policy"),  # overlap
        (["eval", "1", "1", "600", "2:540:600", "1:540:600"], 1, "invalid_policy"),  # unsorted
        (["eval", "1", "2", "600", "1:540:1080", "2:540:1080"], 0, "open_window"),
        (["eval", "1", "8", "600", "1:540:1080"], 1, "invalid_policy"),
    ]
    for args, rc, want in sched_cases:
        r = run(args)
        assert r.returncode == rc and r.stdout.strip() == want, (args, r.returncode, r.stdout)
        if rc == 0:
            ok += 1
        else:
            neg += 1

    tracked = sorted(p.name for p in BASE.iterdir() if p.is_file() and p.name != "SHA256SUMS" and ".mcpbackup." not in p.name)
    lines = [f"{hashlib.sha256((BASE / n).read_bytes()).hexdigest()}  {n}" for n in tracked]
    (BASE / "SHA256SUMS").write_text("\n".join(lines) + "\n", encoding="utf-8")
    chk = subprocess.run(["sha256sum", "-c", "SHA256SUMS"], cwd=BASE, capture_output=True, text=True, check=True)
    sha_ok = sum(1 for l in chk.stdout.splitlines() if l.endswith(": OK"))
    print(f"P2P_SCHED size={ELF.stat().st_size} PARITY_OK={ok} NEG_OK={neg} SHA256SUMS={sha_ok}/{len(tracked)} INTERP=0 DYN_SEC=0 NEEDED=0")


if __name__ == "__main__":
    main()
