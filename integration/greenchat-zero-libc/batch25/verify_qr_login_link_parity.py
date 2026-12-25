#!/usr/bin/env python3
"""Parity + static ELF verification for batch25/gs_greenchat_qr_login_link.elf."""
import hashlib
import subprocess
from pathlib import Path

BASE = Path(__file__).resolve().parent
ELF = BASE / "gs_greenchat_qr_login_link.elf"


def run(args):
    return subprocess.run([str(ELF), *args], env={"PATH": ""}, capture_output=True, text=True, check=False)


def main():
    prog = subprocess.run(["readelf", "-lW", str(ELF)], capture_output=True, text=True, check=True).stdout
    dyn = subprocess.run(["readelf", "-dW", str(ELF)], capture_output=True, text=True, check=True).stdout
    assert "INTERP" not in prog and "There is no dynamic section" in dyn and "(NEEDED)" not in dyn
    assert run(["--selftest"]).returncode == 0

    tok_up = "0123456789ABCDEF" * 6
    tok_lo = tok_up.lower()
    ok = 0
    neg = 0

    cases = [
        ("0", f"  {tok_up}  ", 0, f"1 {tok_lo}"),
        ("1", tok_up, 1, "INVALID"),
        ("0", f"https://greenchat.globalsystem.cc/auth/qr#token={tok_up}", 0, f"2 {tok_lo}"),
        ("1", f"https://greenchat.globalsystem.cc/auth/qr#token={tok_up}", 0, f"2 {tok_lo}"),
        ("0", f"GREENCHAT://AUTH/QR/{tok_up}/", 0, f"3 {tok_lo}"),
        ("1", f"greenchat://auth/qr/{tok_up}", 1, "INVALID"),
        ("0", f"https://example.org/#/auth/qr/{tok_up}/?x=1", 0, f"4 {tok_lo}"),
        ("0", f"http://example.org/#/auth/qr/{tok_up}", 0, f"4 {tok_lo}"),
        ("0", f"http://example.org/#/auth/qr/{tok_up}extra", 1, "INVALID"),
        ("0", "https://greenchat.globalsystem.cc/auth/qr#token=" + "z" * 96, 1, "INVALID"),
        ("0", "ftp://example.org/#/auth/qr/" + tok_lo, 1, "INVALID"),
    ]
    for mode, raw, rc, want in cases:
        r = run(["parse", mode, raw])
        assert r.returncode == rc and r.stdout.strip() == want, (mode, raw, r.returncode, r.stdout)
        if rc == 0:
            ok += 1
        else:
            neg += 1

    tracked = sorted(p.name for p in BASE.iterdir() if p.is_file() and p.name != "SHA256SUMS" and ".mcpbackup." not in p.name)
    lines = [f"{hashlib.sha256((BASE / n).read_bytes()).hexdigest()}  {n}" for n in tracked]
    (BASE / "SHA256SUMS").write_text("\n".join(lines) + "\n", encoding="utf-8")
    chk = subprocess.run(["sha256sum", "-c", "SHA256SUMS"], cwd=BASE, capture_output=True, text=True, check=True)
    sha_ok = sum(1 for l in chk.stdout.splitlines() if l.endswith(": OK"))
    print(f"QR_LOGIN size={ELF.stat().st_size} PARITY_OK={ok} NEG_OK={neg} SHA256SUMS={sha_ok}/{len(tracked)} INTERP=0 DYN_SEC=0 NEEDED=0")


if __name__ == "__main__":
    main()
