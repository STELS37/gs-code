#!/usr/bin/env python3
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_social_content.elf")

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def ref_media(kind, fid, w, h, dur_ms, poster_id, mode):
    if kind not in ("photo", "video"): return "invalid_media_kind"
    if fid <= 0: return "invalid_file_id"
    if not (0 < w <= 16384): return "invalid_width"
    if not (0 < h <= 16384): return "invalid_height"
    if w * 20 < h or w > h * 20: return "invalid_aspect_ratio"
    is_video = (kind == "video")
    if is_video:
        if dur_ms <= 0: return "invalid_duration_ms"
    else:
        if dur_ms >= 0: return "photo_cannot_have_duration"
        if poster_id >= 0: return "photo_cannot_have_poster"
    if is_video and poster_id == 0: return "invalid_poster_file_id"
    if mode == "reel":
        if not is_video: return "reel_requires_video"
        if dur_ms > 180000: return "reel_too_long"
        if poster_id <= 0: return "reel_poster_required"
    elif mode == "story":
        if is_video and dur_ms > 60000: return "story_video_too_long"
    return "OK"

def ref_audience(aud, owner_id, viewer_id, follows, blocked):
    if owner_id <= 0 or viewer_id <= 0: return 0
    if aud not in ("public", "followers"): return 0
    if follows not in (0, 1) or blocked != 0: return 0
    if owner_id == viewer_id: return 1
    return 1 if (aud == "public" or follows == 1) else 0

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=7/7" in r.stdout, r.stdout + r.stderr
    parity = 0
    media_cases = [
        ("photo", 1, 1080, 1920, -1, -1, "norm"),
        ("photo", 1, 2001, 100, -1, -1, "norm"),
        ("photo", 1, 2000, 100, -1, -1, "norm"),
        ("photo", 1, 100, 2000, -1, -1, "norm"),
        ("photo", 1, 99, 2000, -1, -1, "norm"),
        ("photo", 0, 100, 100, -1, -1, "norm"),
        ("photo", 1, 100, 100, 10, -1, "norm"),
        ("photo", 1, 100, 100, -1, 5, "norm"),
        ("photo", 1, 100, 100, -1, -1, "reel"),
        ("video", 2, 1080, 1920, 180000, 3, "reel"),
        ("video", 2, 1080, 1920, 180001, 3, "reel"),
        ("video", 2, 1080, 1920, 15000, -1, "reel"),
        ("video", 2, 1080, 1920, 60000, -1, "story"),
        ("video", 2, 1080, 1920, 60001, -1, "story"),
        ("audio", 5, 100, 100, 1000, -1, "norm"),
    ]
    for kind, fid, w, h, dur, pos, mode in media_cases:
        exp = ref_media(kind, fid, w, h, dur, pos, mode)
        r = run("--media", kind, str(fid), str(w), str(h), str(dur), str(pos), mode)
        assert r.returncode == 0 and r.stdout.strip() == exp, (kind, fid, w, h, dur, pos, mode, exp, r.stdout.strip())
        parity += 1
    for aud, owner, viewer, follows, blocked in [
        ("public", 1, 2, 0, 0),
        ("public", 1, 2, 0, 1),
        ("public", 1, 1, 0, 0),
        ("followers", 1, 2, 1, 0),
        ("followers", 1, 2, 0, 0),
        ("followers", 1, 1, 0, 0),
        ("private", 1, 1, 0, 0),
        ("corrupt", 1, 1, 1, 0),
        ("public", 0, 1, 0, 0),
    ]:
        exp = str(ref_audience(aud, owner, viewer, follows, blocked))
        r = run("--audience", aud, str(owner), str(viewer), str(follows), str(blocked))
        assert r.returncode == 0 and r.stdout.strip() == exp, (aud, owner, viewer, follows, blocked, exp, r.stdout.strip())
        parity += 1
    for ts, exp in [("0", "86400"), ("1700000000", "1700086400"), ("-1", "ERR")]:
        r = run("--ttl", ts)
        assert r.returncode == 0 and r.stdout.strip() == exp, (ts, exp, r.stdout.strip())
        parity += 1
    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--bogus").returncode == 2; neg += 1
    assert run("--ttl").returncode == 2; neg += 1
    print(f"PARITY_OK={parity} NEG_OK={neg}")

if __name__ == "__main__":
    main()
