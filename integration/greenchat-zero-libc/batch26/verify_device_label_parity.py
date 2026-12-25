#!/usr/bin/env python3
"""Parity + static ELF verification for batch26/gs_greenchat_device_label.elf."""
import hashlib
import subprocess
from pathlib import Path

BASE = Path(__file__).resolve().parent
ELF = BASE / "gs_greenchat_device_label.elf"


def run(args):
    return subprocess.run([str(ELF), *args], env={"PATH": ""}, capture_output=True, text=True, check=False)


def main():
    prog = subprocess.run(["readelf", "-lW", str(ELF)], capture_output=True, text=True, check=True).stdout
    dyn = subprocess.run(["readelf", "-dW", str(ELF)], capture_output=True, text=True, check=True).stdout
    assert "INTERP" not in prog and "There is no dynamic section" in dyn and "(NEEDED)" not in dyn
    assert run(["--selftest"]).returncode == 0

    cases = [
        ("Mozilla/5.0 (X11; Linux x86_64) Chrome/120.0", "Chrome on Linux"),
        ("Mozilla/5.0 (Windows NT 10.0) Edg/120.0", "Edge on Windows"),
        ("GreenChat Desktop macOS", "Green Chat on macOS"),
        ("Mozilla/5.0 (iPhone) CriOS/120", "Chrome on iOS"),
        ("Android 14", "Android"),
        ("Firefox/120", "Firefox"),
        ("", "Unknown device"),
        ("UNKNOWN", "Unknown device"),
        ("\u200b\u202e   My\t\tCustom   Device  ", "My Custom Device"),
        ("A" * 80, "A" * 64),
    ]
    ok = 0
    for raw, want in cases:
        r = run(["label", raw])
        assert r.returncode == 0 and r.stdout.strip() == want, (repr(raw), r.returncode, r.stdout)
        ok += 1

    neg = 0
    assert run(["unknown-mode"]).returncode == 1; neg += 1

    tracked = sorted(p.name for p in BASE.iterdir() if p.is_file() and p.name != "SHA256SUMS" and ".mcpbackup." not in p.name)
    lines = [f"{hashlib.sha256((BASE / n).read_bytes()).hexdigest()}  {n}" for n in tracked]
    (BASE / "SHA256SUMS").write_text("\n".join(lines) + "\n", encoding="utf-8")
    chk = subprocess.run(["sha256sum", "-c", "SHA256SUMS"], cwd=BASE, capture_output=True, text=True, check=True)
    sha_ok = sum(1 for l in chk.stdout.splitlines() if l.endswith(": OK"))
    print(f"DEVICE_LABEL size={ELF.stat().st_size} PARITY_OK={ok} NEG_OK={neg} SHA256SUMS={sha_ok}/{len(tracked)} INTERP=0 DYN_SEC=0 NEEDED=0")


if __name__ == "__main__":
    main()
