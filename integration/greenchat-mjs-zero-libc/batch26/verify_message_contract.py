#!/usr/bin/env python3
import math, os, struct, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_message_contract.elf")

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def ref_phys(k):
    if k in ("text", "note", "contact", "location"): return "text"
    if k in ("audio", "file", "photo", "video", "voice", "sticker"): return k
    if k == "poll": return "poll"
    return "unknown"

def ref_mime(k, m):
    ml = m.lower()
    if k == "photo": return "OK" if ml.startswith("image/") else "ERR_IMAGE"
    if k == "video": return "OK" if ml.startswith("video/") else "ERR_VIDEO"
    if k in ("voice", "audio"): return "OK" if ml.startswith("audio/") else "ERR_AUDIO"
    return "OK"

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=7/7" in r.stdout, r.stdout + r.stderr
    parity = 0
    for k in ["text", "note", "contact", "location", "audio", "file", "photo", "video", "voice", "sticker", "poll", "", "NOTE"]:
        assert run("--phys", k).stdout.strip() == ref_phys(k); parity += 1
    for k in ["photo", "video", "voice", "audio", "text"]:
        for m in ["image/png", "IMAGE/JPEG", "video/mp4", "audio/ogg", "application/pdf", "image", ""]:
            assert run("--mime", k, m).stdout.strip() == ref_mime(k, m); parity += 1
    for x in [0.0, -0.0, 1.0, -1.0, 0.5, 1.5, 2.0, 42.0, float(2**53 - 1), float(2**53), math.inf, math.nan]:
        raw = struct.pack("<d", x)
        lo, hi = struct.unpack("<II", raw)
        exp = 1 if (math.isfinite(x) and x > 0 and x == int(x) and x <= 2**53 - 1) else 0
        r = run("--b64pos", str(hi), str(lo))
        assert r.returncode == 0 and r.stdout.strip() == str(exp), (x, hi, lo, exp, r.stdout.strip())
        parity += 1
    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--b64pos", "abc", "0").returncode == 2; neg += 1
    assert run("--phys").returncode == 2; neg += 1
    print(f"PARITY_OK={parity} NEG_OK={neg}")

if __name__ == "__main__":
    main()
