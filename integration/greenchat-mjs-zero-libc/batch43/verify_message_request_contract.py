#!/usr/bin/env python3
"""Differential parity verifier for batch43 (verify-message-request-contract.mjs)."""
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_message_request_contract.elf")

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=7/7" in r.stdout, r.stdout + r.stderr

    checked = 0
    for k, m in [
        ("photo", "image/png"), ("photo", "IMAGE/JPEG"), ("photo", "video/mp4"), ("photo", "image"),
        ("video", "video/webm"), ("video", "VIDEO/MP4"), ("video", "audio/ogg"),
        ("voice", "audio/ogg"), ("voice", "AUDIO/MPEG"), ("voice", "image/png"),
        ("audio", "audio/wav"), ("audio", "application/octet-stream"),
        ("file", "application/pdf"), ("text", "text/plain"),
    ]:
        ml = m.lower()
        ok = True
        if k == "photo": ok = ml.startswith("image/")
        elif k == "video": ok = ml.startswith("video/")
        elif k in ("voice", "audio"): ok = ml.startswith("audio/")
        res = run("--kind-mime", k, m)
        assert res.returncode == 0 and res.stdout.strip() == ("OK" if ok else "ERR"), (k, m, res.stdout)
        checked += 1

    for k in ["note", "contact", "location", "audio", "voice", "photo", "video", "file", "text", "sticker"]:
        exp = "text" if k in ("note", "contact", "location") else ("file" if k == "audio" else k)
        res = run("--physical", k)
        assert res.returncode == 0 and res.stdout.strip() == exp, (k, res.stdout)
        checked += 1

    for s in ["", "   ", "  gen-1  ", "a" * 64, "a" * 65, "  " + "b" * 64 + "  "]:
        st = s.strip()
        exp = f"OK:{st}" if (0 < len(st) <= 64) else "ERR"
        res = run("--draft-gen", s)
        assert res.returncode == 0 and res.stdout.strip() == exp, (s, res.stdout)
        checked += 1

    for v, exp in [("1", "OK"), ("42", "OK"), ("9007199254740991", "OK"), ("9007199254740992", "ERR"), ("0", "ERR"), ("-1", "ERR"), ("1.5", "ERR")]:
        res = run("--pos-int", v)
        assert res.returncode == 0 and res.stdout.strip() == exp, (v, res.stdout)
        checked += 1

    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--bogus").returncode == 2; neg += 1
    assert run("--kind-mime", "photo").returncode == 2; neg += 1
    print(f"PARITY_OK={checked} NEG_OK={neg}")

if __name__ == "__main__":
    main()
