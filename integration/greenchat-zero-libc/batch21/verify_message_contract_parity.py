#!/usr/bin/env python3
"""Parity + static ELF verification for batch21/gs_greenchat_message_contract.elf."""
import hashlib
import subprocess
from pathlib import Path

BASE = Path(__file__).resolve().parent
ELF = BASE / "gs_greenchat_message_contract.elf"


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

    for k, want in [("text", "text"), ("note", "text"), ("contact", "text"), ("location", "text"),
                    ("poll", "text"), ("photo", "file"), ("video", "file"), ("voice", "file"),
                    ("audio", "file"), ("file", "file"), ("sticker", "file"), ("NOTE", "text")]:
        r = run(["physical", k])
        assert r.returncode == 0 and r.stdout.strip() == want, (k, r.returncode, r.stdout)
        ok += 1

    mime_cases = [
        ("photo", "image/png", True), ("photo", "IMAGE/JPEG", True), ("photo", "video/mp4", False),
        ("photo", "imagex/png", False), ("video", "video/mp4", True), ("video", "Video/WebM", True),
        ("video", "image/png", False), ("voice", "audio/ogg", True), ("audio", "Audio/MPEG", True),
        ("audio", "application/pdf", False), ("file", "application/pdf", True), ("text", "", True),
        ("PHOTO", "application/pdf", True),
    ]
    for kind, mime, expect_ok in mime_cases:
        r = run(["mime", kind, mime])
        assert (r.returncode == 0) == expect_ok, (kind, mime, r.returncode, r.stdout)
        if expect_ok:
            ok += 1
        else:
            neg += 1

    for val, expect_ok in [("1", True), ("42", True), ("9007199254740991", True),
                           ("0", False), ("01", False), ("-1", False),
                           ("9007199254740992", False), ("12a", False), ("", False)]:
        r = run(["pos-safe-int", val])
        assert (r.returncode == 0) == expect_ok, (val, r.returncode, r.stdout)
        if expect_ok:
            ok += 1
        else:
            neg += 1

    for txt, max_cp, expect_ok in [
        ("  hello  ", "5", True), ("  😀😀  ", "2", True), ("  😀😀  ", "1", False),
        ("   \t\r\n  ", "10", False), ("\u00a0\u3000a\ufeff", "1", True), ("ab", "1", False),
        ("ok", "0", False),
    ]:
        r = run(["text-bounds", txt, max_cp])
        assert (r.returncode == 0) == expect_ok, (repr(txt), max_cp, r.returncode, r.stdout)
        if expect_ok:
            ok += 1
        else:
            neg += 1

    tracked = sorted(p.name for p in BASE.iterdir() if p.is_file() and p.name != "SHA256SUMS" and ".mcpbackup." not in p.name)
    lines = [f"{hashlib.sha256((BASE / n).read_bytes()).hexdigest()}  {n}" for n in tracked]
    (BASE / "SHA256SUMS").write_text("\n".join(lines) + "\n", encoding="utf-8")
    chk = subprocess.run(["sha256sum", "-c", "SHA256SUMS"], cwd=BASE, capture_output=True, text=True, check=True)
    sha_ok = sum(1 for l in chk.stdout.splitlines() if l.endswith(": OK"))
    print(f"MSG_CONTRACT size={ELF.stat().st_size} PARITY_OK={ok} NEG_OK={neg} SHA256SUMS={sha_ok}/{len(tracked)} INTERP=0 DYN_SEC=0 NEEDED=0")


if __name__ == "__main__":
    main()
