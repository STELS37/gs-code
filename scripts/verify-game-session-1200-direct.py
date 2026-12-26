#!/usr/bin/env python3
"""Reproducible isolated verifier for persistent 1,200-tick game_session.gs
using the direct 10-term && chain (no g_valid_v1 workaround) on S4 gen2 (0e22e5e2...).

Strictly NOT named scripts/test-*.py. Never modifies live gs_driver_p3.elf or
selfhost-pure-gs/gen/*.
"""
from __future__ import annotations

import hashlib
import json
import math
import os
import shutil
import struct
import subprocess
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LIVE_GEN = ROOT / "selfhost-pure-gs" / "gen"
DRIVER_BIN = ROOT / "selfhost-pure-gs" / "bin" / "gs_driver_p3.elf"
DRIVER_RT = ROOT / "selfhost-pure-gs" / "runtime" / "gs_driver_p3.elf"
LIVE_S4 = LIVE_GEN / "native-record-emitter-linux.elf"
S4_SRC = ROOT / "src" / "selfhost" / "record-emitter.gs"
COMPILE_SH = ROOT / "scripts" / "gs-selfhost-compile.sh"
SLOOP_GS = ROOT / "std" / "session_loop.gs"
GSESS_GS = ROOT / "examples" / "universal-game-exam" / "game_session.gs"

EXPECTED_DRV_SHA = "dd7b224a8450ae926c139768a91bf15de72f8ba9f16ae31ab1109869c865f8e7"
EXPECTED_BASE_S4_SHA = "6d7918c6408899c0fc924c700656c32703db9fa90b834bf8785bf0da9c03d24b"
EXPECTED_NEW_S4_SHA = "0e22e5e2f799969140ab68e151397aac0af6e68043e6e5785efa8526c0de435b"
EXPECTED_FINAL_HASH = 990247305
TARGET_BUDGET_MS = 16.7

OLD_FN = """fn g_valid_v1(magic:int, v1ver:int, v1tick:int, v1x:int, v1y:int, v1score:int) -> int =
  magic != 1446199601 ? 0 :
  (v1ver != 1 ? 0 :
  ((v1tick < 0 || v1tick > 100000000) ? 0 :
  ((v1x < 0 || v1x > 1000) ? 0 :
  ((v1y < 0 || v1y > 1000) ? 0 :
  ((v1score < 0 || v1score > 100000000) ? 0 : 1)))));

"""

OLD_CALL = """  g_valid_v1(magic, v1ver, v1tick, v1x, v1y, v1score) == 0 ?
  g_set_err(buf, 5) :
  (let seed = g_next_seed(v1tick + v1score + 42) in
   let tx = (seed % 900) + 50 in
   let ty = (g_next_seed(seed) % 900) + 50 in
   let nhash = g_state_hash(2, v1tick, 1000, 1000, v1x, v1y, 100, tx, ty, v1score, 0, seed, 0) in
   let b_ok = gs_set(buf, 1, 0) in
   let b_st = g_write_state(b_ok, 2, v1tick, 1000, 1000, v1x, v1y, 100, tx, ty, v1score, 0, seed, 0, nhash) in
   let b_m1 = gs_set(b_st, 54, 2) in
   gs_set(b_m1, 55, 1));"""

NEW_CALL = """  (magic == 1446199601 && v1ver == 1 && v1tick >= 0 && v1tick <= 100000000 &&
   v1x >= 0 && v1x <= 1000 && v1y >= 0 && v1y <= 1000 && v1score >= 0 && v1score <= 100000000) ?
  (let seed = g_next_seed(v1tick + v1score + 42) in
   let tx = (seed % 900) + 50 in
   let ty = (g_next_seed(seed) % 900) + 50 in
   let nhash = g_state_hash(2, v1tick, 1000, 1000, v1x, v1y, 100, tx, ty, v1score, 0, seed, 0) in
   let b_ok = gs_set(buf, 1, 0) in
   let b_st = g_write_state(b_ok, 2, v1tick, 1000, 1000, v1x, v1y, 100, tx, ty, v1score, 0, seed, 0, nhash) in
   let b_m1 = gs_set(b_st, 54, 2) in
   gs_set(b_m1, 55, 1)) :
  g_set_err(buf, 5);"""


def sha256(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def pack_buf(slots: list[int]) -> bytes:
    return struct.pack("<II64i", 64, 0, *slots)


def percentile(vals: list[float], pct: float) -> float:
    return vals[min(len(vals) - 1, max(0, int(math.ceil(pct * len(vals))) - 1))]


def initial_state() -> list[int]:
    b = [0] * 64
    b[2], b[3], b[4], b[5], b[6], b[7], b[8] = 2, 0, 1000, 1000, 500, 500, 100
    b[9], b[10], b[11], b[12], b[13], b[14] = 516, 500, 0, 0, 42, 0
    return b


def build_input_log(n: int) -> list[tuple[int, int, int, int]]:
    return [
        (
            16 if (i % 3 != 0) else 17,
            -1 if (i % 7 == 0) else (1 if (i % 2 == 0) else 0),
            1 if (i % 5 == 0) else (-1 if (i % 11 == 0) else 0),
            1 if (i % 4 == 0) else 0,
        )
        for i in range(n)
    ]


def xact(proc: subprocess.Popen[bytes], slots: list[int]) -> tuple[list[int], float]:
    assert proc.stdin is not None and proc.stdout is not None
    t0 = time.perf_counter()
    proc.stdin.write(pack_buf(slots))
    proc.stdin.flush()
    raw = proc.stdout.read(256)
    dt_ms = (time.perf_counter() - t0) * 1000.0
    assert len(raw) == 256, f"expected 256B response, got {len(raw)}B"
    return list(struct.unpack("<64i", raw)), dt_ms


def main() -> int:
    assert sha256(DRIVER_BIN) == EXPECTED_DRV_SHA
    assert sha256(DRIVER_RT) == EXPECTED_DRV_SHA
    assert sha256(LIVE_S4) in (EXPECTED_BASE_S4_SHA, EXPECTED_NEW_S4_SHA)

    with tempfile.TemporaryDirectory(prefix="gs_gsess_1200_direct_") as td:
        work = Path(td)
        gen1, gen2 = work / "gen1", work / "gen2"
        shutil.copytree(LIVE_GEN, gen1)
        s4_args = [
            "--ordinal", "-1", "--regions", "2", "--scalars", "0",
            "--geo", "2097152,1048576,0", "--region-result", "--zero-owned",
        ]
        env = {"PATH": os.environ.get("PATH", "/usr/bin:/bin")}
        subprocess.run(
            [str(COMPILE_SH), str(S4_SRC), str(gen1 / "native-record-emitter-linux.elf"), *s4_args, "--gen-dir", str(LIVE_GEN)],
            cwd=ROOT, env=env, check=True, stdout=subprocess.DEVNULL,
        )
        shutil.copytree(gen1, gen2)
        subprocess.run(
            [str(COMPILE_SH), str(S4_SRC), str(gen2 / "native-record-emitter-linux.elf"), *s4_args, "--gen-dir", str(gen1)],
            cwd=ROOT, env=env, check=True, stdout=subprocess.DEVNULL,
        )
        s4_sha = sha256(gen2 / "native-record-emitter-linux.elf")
        assert s4_sha == EXPECTED_NEW_S4_SHA, f"S4 gen2 sha mismatch: {s4_sha}"

        sess_text = GSESS_GS.read_text(encoding="utf-8")
        assert OLD_FN in sess_text and OLD_CALL in sess_text, "g_valid_v1 block not found in game_session.gs"
        sess_d10 = sess_text.replace(OLD_FN, "", 1).replace(OLD_CALL, NEW_CALL, 1)
        assert "g_valid_v1" not in sess_d10
        combined = work / "game_session_direct10.gs"
        combined.write_text(SLOOP_GS.read_text(encoding="utf-8") + "\n" + sess_d10, encoding="utf-8")

        e1, e2 = work / "gsess1.elf", work / "gsess2.elf"
        for out in (e1, e2):
            subprocess.run(
                [str(DRIVER_BIN), "--det-compile", str(combined), str(out),
                 "--cli", "--no-isolate", "--regions", "0", "--scalars", "0"],
                cwd=ROOT, env={"GS_SELFHOST_GEN_DIR": str(gen2)}, check=True, stdout=subprocess.DEVNULL,
            )
        h1, h2 = sha256(e1), sha256(e2)
        assert h1 == h2, f"NON_DET_REBUILD: {h1} != {h2}"

        proc = subprocess.Popen([str(e1)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={})
        try:
            st_in = [0] * 64
            st_in[0] = 3
            st_out, _ = xact(proc, st_in)
            assert st_out[1] == 0 and st_out[2] == 8

            mig = [0] * 64
            mig[0], mig[48], mig[49], mig[50], mig[51], mig[52], mig[53] = 1, 1446199601, 1, 123, 250, 750, 90
            mo, _ = xact(proc, mig)
            assert mo[1] == 0 and mo[54] == 2 and mo[55] == 1

            bad_v1 = [
                (48, 999), (48, 0), (48, -1), (49, 2),
                (50, -1), (50, 100000001), (51, -1), (51, 1001),
                (52, -1), (52, 1001), (53, -1), (53, 100000001),
            ]
            for idx, val in bad_v1:
                c = list(mig)
                c[idx] = val
                bo, _ = xact(proc, c)
                assert bo[1] == 5 and bo[2] == 0

            log = build_input_log(1200)
            s = initial_state()
            times_ms: list[float] = []
            for dt, mx, my, act in log:
                s[0], s[16], s[17], s[18], s[19] = 0, dt, mx, my, act
                s, el = xact(proc, s)
                assert s[1] == 0
                times_ms.append(el)
            assert proc.stdin is not None
            proc.stdin.close()
            rc = proc.wait(timeout=5)
            assert rc == 0, f"session exited with rc={rc}"
        finally:
            if proc.poll() is None:
                proc.kill()

        assert s[3] == 1200 and s[15] == EXPECTED_FINAL_HASH, f"final mismatch: tick={s[3]} hash={s[15]}"
        ts = sorted(times_ms)
        missed = sum(1 for t in times_ms if t > TARGET_BUDGET_MS)
        assert missed == 0, f"missed_16_7ms={missed} > 0"

        print("GAME_SESSION_1200_DIRECT_PASS " + json.dumps({
            "s4_gen2_sha256": s4_sha,
            "session_elf_sha256": h1,
            "session_elf_bytes": e1.stat().st_size,
            "det_rebuild": "2/2",
            "selftest": "8/8",
            "v1_boundary": "12/12",
            "ticks": 1200,
            "final_hash": s[15],
            "final_score": s[11],
            "final_collisions": s[14],
            "p50_ms": round(percentile(ts, 0.50), 4),
            "p95_ms": round(percentile(ts, 0.95), 4),
            "p99_ms": round(percentile(ts, 0.99), 4),
            "max_ms": round(ts[-1], 4),
            "total_ms": round(sum(times_ms), 2),
            "missed_16_7ms": missed,
        }, sort_keys=True))

    assert sha256(DRIVER_BIN) == EXPECTED_DRV_SHA
    assert sha256(DRIVER_RT) == EXPECTED_DRV_SHA
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
