#!/usr/bin/env python3
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
BIN = os.path.join(DIR, "gs_greenchat_message_request_contract.elf")


def run(*args):
    p = subprocess.run([BIN, *args], capture_output=True, text=True, env={"PATH": ""}, timeout=10)
    return p.returncode, p.stdout.strip(), p.stderr.strip()


def py_mime(kind, mime):
    m = mime.lower()
    if kind == "photo" and not m.startswith("image/"):
        return 1
    if kind == "video" and not m.startswith("video/"):
        return 2
    if kind == "voice" and not m.startswith("audio/"):
        return 3
    if kind == "audio" and not m.startswith("audio/"):
        return 4
    return 0


def py_phys(kind):
    if kind in ("note", "contact", "location"):
        return 1
    if kind == "audio":
        return 2
    return 0


def py_bounds(s, mode):
    t = s.strip(" \t\n\r\v\f")
    if not t:
        return -1 if mode == 1 else 0
    if mode == 1 and not (1 <= len(t) <= 64):
        return -1
    st = len(s) - len(s.lstrip(" \t\n\r\v\f"))
    en = len(s.rstrip(" \t\n\r\v\f"))
    return st * 1048576 + en


def main():
    rc, out, _ = run("--selftest")
    assert rc == 0 and out == "SELFTEST_OK=6/6", f"selftest failed: {rc} {out}"

    parity = 0
    for kind, mime in [
        ("photo", "image/jpeg"),
        ("photo", "IMAGE/png"),
        ("photo", "video/mp4"),
        ("video", "video/webm"),
        ("video", "image/png"),
        ("voice", "audio/ogg"),
        ("voice", "text/plain"),
        ("audio", "audio/mpeg"),
        ("audio", "application/octet-stream"),
        ("text", "text/plain"),
    ]:
        exp = py_mime(kind, mime)
        rc, out, _ = run("mime", kind, mime)
        assert rc == (0 if exp == 0 else 1) and out == str(exp)
        parity += 1

    for kind in ["note", "contact", "location", "audio", "photo", "text"]:
        rc, out, _ = run("phys", kind)
        assert rc == 0 and out == str(py_phys(kind))
        parity += 1

    for mode, s in [
        (0, "  abc "),
        (0, "   "),
        (1, "  abc "),
        (1, "   "),
        (1, "x" * 64),
        (1, "x" * 65),
    ]:
        exp = py_bounds(s, mode)
        rc, out, _ = run("bounds", str(mode), s)
        assert rc == (0 if exp >= 0 else 1) and out == str(exp)
        parity += 1

    neg = 0
    for bad in [(), ("mime", "photo"), ("phys",), ("bounds", "abc", "x")]:
        rc, _, _ = run(*bad)
        assert rc == 2
        neg += 1

    print(f"PARITY_OK={parity} NEG_OK={neg}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
