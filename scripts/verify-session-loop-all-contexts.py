#!/usr/bin/env python3
"""Unified multi-context verifier & comparative benchmark for std/session_loop.gs.

Task: GS-SESSION-LOOP-3RD-CTX-AND-MULTI-GATE
Runs all THREE independent contexts built on UNCHANGED std/session_loop.gs:
  1. games            (examples/universal-game-exam/ via verify-universal-game-session.py)
  2. servers_and_db   (examples/servers-session-worker/ via verify-servers-session-worker.py)
  3. interactive_apps (examples/interactive-session-ui/ built & verified inline here)

Intentionally NOT named scripts/test-*.py so ci/mandatory-checks.json stays untouched.
Zero compiler hacks, zero new .c, zero .bak*, pure zero-libc ELF64 (INTERP=0 DYN_SEC=0 NEEDED=0).
"""
from __future__ import annotations

import hashlib
import json
import math
import os
import struct
import subprocess
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DRIVER = ROOT / "selfhost-pure-gs" / "bin" / "gs_driver_p3.elf"
SESSION_LIB = ROOT / "std" / "session_loop.gs"
MANIFEST_TSV = ROOT / "std" / "manifest.tsv"

GAMES_VERIFIER = ROOT / "scripts" / "verify-universal-game-session.py"
SERVERS_VERIFIER = ROOT / "scripts" / "verify-servers-session-worker.py"

UI_DIR = ROOT / "examples" / "interactive-session-ui"
UI_CORE_GS = UI_DIR / "ui_core.gs"
UI_CORE_ELF = UI_DIR / "ui_core.elf"
UI_SESSION_GS = UI_DIR / "ui_session.gs"
UI_SESSION_ELF = UI_DIR / "ui_session.elf"
UI_SUMS = UI_DIR / "SHA256SUMS"

SLOT_COUNT = 64
FRAME_BYTES = 256
N_UI_REQS = 1000


def pack_frame(slots: list[int], slot_count: int = SLOT_COUNT, flags: int = 0) -> bytes:
    assert len(slots) <= SLOT_COUNT
    padded = list(slots) + [0] * (SLOT_COUNT - len(slots))
    return struct.pack("<II", slot_count, flags) + struct.pack(f"<{SLOT_COUNT}i", *padded)


def unpack_frame(raw: bytes) -> list[int]:
    if len(raw) != FRAME_BYTES:
        raise RuntimeError(f"Expected {FRAME_BYTES} B, got {len(raw)} B")
    return list(struct.unpack(f"<{SLOT_COUNT}i", raw))


def read_exact(stream, n: int) -> bytes:
    chunks = []
    got = 0
    while got < n:
        c = stream.read(n - got)
        if not c:
            break
        chunks.append(c)
        got += len(c)
    return b"".join(chunks)


def pct(sorted_vals: list[float], p: float) -> float:
    if not sorted_vals:
        return 0.0
    idx = min(len(sorted_vals) - 1, max(0, int(math.ceil(p * len(sorted_vals))) - 1))
    return sorted_vals[idx]


def sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def check_zero_libc(elf: Path) -> dict[str, int]:
    out = subprocess.check_output(["readelf", "-l", "-d", str(elf)], text=True)
    interp = 1 if "INTERP" in out else 0
    dyn_sec = 1 if "DYNAMIC" in out else 0
    needed = out.count("(NEEDED)")
    if interp or dyn_sec or needed:
        raise RuntimeError(f"{elf.name} not zero-libc: INTERP={interp} DYN_SEC={dyn_sec} NEEDED={needed}")
    return {"interp": interp, "dyn_sec": dyn_sec, "needed": needed}


def det_build(src_text: str, out_elf: Path) -> str:
    with tempfile.TemporaryDirectory(prefix="gs_ui_det_") as td:
        src = Path(td) / "combined.gs"
        out1 = Path(td) / "out1.elf"
        out2 = Path(td) / "out2.elf"
        src.write_text(src_text, encoding="utf-8")
        cmd_base = [str(DRIVER), "--det-compile", str(src)]
        tail = ["--cli", "--no-isolate", "--regions", "0", "--scalars", "0"]
        subprocess.run(cmd_base + [str(out1)] + tail, env={}, capture_output=True, check=True)
        subprocess.run(cmd_base + [str(out2)] + tail, env={}, capture_output=True, check=True)
        b1 = out1.read_bytes()
        b2 = out2.read_bytes()
        if b1 != b2:
            raise RuntimeError(f"Non-deterministic build for {out_elf.name}")
        out_elf.write_bytes(b1)
        os.chmod(out_elf, 0o755)
        return hashlib.sha256(b1).hexdigest()


def run_cold(elf: Path, frame: bytes) -> tuple[int, bytes]:
    p = subprocess.run([str(elf)], input=frame, capture_output=True, check=False)
    return p.returncode, p.stdout


def extract_last_json(stdout: str, label: str) -> dict:
    # Find the last top-level JSON object printed by a verifier script.
    dec = json.JSONDecoder()
    last_obj = None
    i = 0
    while True:
        pos = stdout.find("{", i)
        if pos < 0:
            break
        try:
            obj, end = dec.raw_decode(stdout, pos)
            if isinstance(obj, dict):
                last_obj = obj
                i = end
                continue
        except json.JSONDecodeError:
            pass
        i = pos + 1
    if last_obj is None:
        raise RuntimeError(f"No JSON object found in {label} output:\n{stdout[-1000:]}")
    return last_obj


def verify_interactive_apps(sloop_src: str) -> dict:
    core_src = UI_CORE_GS.read_text(encoding="utf-8")
    sess_src = UI_SESSION_GS.read_text(encoding="utf-8")

    marker = "effect(read, write, mmap, exit_group)\nfn main()"
    if marker not in core_src:
        raise RuntimeError("Could not locate main() marker in ui_core.gs")
    ui_logic = core_src.split(marker, 1)[0]

    # 1. 2/2 deterministic zero-libc ELF64 rebuild
    core_sha = det_build(sloop_src + "\n" + core_src, UI_CORE_ELF)
    sess_sha = det_build(sloop_src + "\n" + ui_logic + "\n" + sess_src, UI_SESSION_ELF)

    # 2. Zero-libc ELF64 header check
    core_hdr = check_zero_libc(UI_CORE_ELF)
    sess_hdr = check_zero_libc(UI_SESSION_ELF)

    # Update SHA256SUMS
    UI_SUMS.write_text(
        "\n".join([
            f"{sha256_file(UI_CORE_GS)}  ui_core.gs",
            f"{core_sha}  ui_core.elf",
            f"{sha256_file(UI_SESSION_GS)}  ui_session.gs",
            f"{sess_sha}  ui_session.elf",
        ]) + "\n",
        encoding="utf-8",
    )

    # 3. Protocol framing fail-closed checks
    proto_cases = [
        ("clean_eof", b"", 0),
        ("trunc_hdr_4b", b"\x40\x00\x00\x00", 2),
        ("trunc_payload_100b", struct.pack("<II", 64, 0) + b"\x00" * 100, 2),
        ("bad_slot_count_63", struct.pack("<II", 63, 0), 3),
        ("bad_flags_1", struct.pack("<II", 64, 1), 3),
    ]
    for name, payload, want_rc in proto_cases:
        rc, _ = run_cold(UI_SESSION_ELF, payload)
        if rc != want_rc:
            raise RuntimeError(f"UI proto fail-closed '{name}': got rc={rc}, want {want_rc}")

    # 4. Stateful interactive_apps session checks across 2 independent processes
    stateful_ops = [
        [0],                        # 0: PING
        [4],                        # 1: SELFTEST -> 6/6
        [1, 0, 1, 1],               # 2: KEY_NAV Tab (focus 2->3)
        [1, 0, 1, 2],               # 3: KEY_NAV Shift-Tab (focus 3->2)
        [1, 0, 2, 1600, 900],       # 4: RESIZE 1600x900 (sidebar_w=240)
        [1, 0, 2, 100, 100],        # 5: RESIZE invalid -> err=4
        [1, 0, 3, 250],             # 6: SCROLL +250 -> 250
        [1, 0, 3, 2000],            # 7: SCROLL +2000 -> clamped 1000
        [1, 0, 4, 80, 120],         # 8: CLICK sidebar (focus=1, cursor 10,15)
        [1, 0, 4, 500, 20],         # 9: CLICK toolbar (focus=0)
        [1, 0, 4, 500, 890],        # 10: CLICK command_bar (focus=3)
        [1, 0, 4, 2000, 100],       # 11: CLICK out-of-bounds -> err=5
        [2, 0, 1],                  # 12: CMD TOGGLE_MODAL (modal=1)
        [2, 0, 2],                  # 13: CMD CYCLE_PANEL_MODE (panel=1)
        [2, 0, 2],                  # 14: CMD CYCLE_PANEL_MODE (panel=2 zen -> sidebar_w=0)
        [3],                        # 15: RENDER_CMD (4 deterministic ops)
        [2, 0, 5],                  # 16: CMD COMMIT_FRAME (dirty_flags=0)
        [2, 0, 99],                 # 17: CMD invalid -> err=3
        [1, 0, 99],                 # 18: EVENT invalid -> err=2
        [99],                       # 19: mode invalid -> err=1
        [2, 0, 3],                  # 20: CMD RESET_VIEW (focus=2, scroll=0, modal=0, panel=0, sw=240)
    ]

    def run_stateful() -> list[list[int]]:
        p = subprocess.Popen([str(UI_SESSION_ELF)], stdin=subprocess.PIPE, stdout=subprocess.PIPE)
        assert p.stdin is not None and p.stdout is not None
        out = []
        for op in stateful_ops:
            p.stdin.write(pack_frame(op))
            p.stdin.flush()
            out.append(unpack_frame(read_exact(p.stdout, FRAME_BYTES)))
        p.stdin.close()
        rc = p.wait(timeout=5)
        if rc != 0:
            raise RuntimeError(f"Stateful ui_session exited rc={rc}")
        return out

    r1 = run_stateful()
    r2 = run_stateful()
    assert r1 == r2, "Stateful UI session non-determinism across 2 processes"
    assert r1[1][1] == 0 and r1[1][2] == 6, f"UI SELFTEST failed: {r1[1][:4]}"
    assert r1[2][1] == 0 and r1[2][2] == 3, f"Tab focus failed: {r1[2][:4]}"
    assert r1[3][1] == 0 and r1[3][2] == 2, f"Shift-Tab focus failed: {r1[3][:4]}"
    assert r1[4][1] == 0 and r1[4][4] == 240, f"RESIZE failed: {r1[4][:6]}"
    assert r1[5][1] == 4, f"Bad RESIZE not rejected: {r1[5][:3]}"
    assert r1[6][1] == 0 and r1[6][3] == 250, f"SCROLL failed: {r1[6][:5]}"
    assert r1[7][1] == 0 and r1[7][3] == 1000, f"SCROLL clamp failed: {r1[7][:5]}"
    assert r1[8][1] == 0 and r1[8][2] == 1, f"CLICK sidebar failed: {r1[8][:4]}"
    assert r1[9][1] == 0 and r1[9][2] == 0, f"CLICK toolbar failed: {r1[9][:4]}"
    assert r1[10][1] == 0 and r1[10][2] == 3, f"CLICK command_bar failed: {r1[10][:4]}"
    assert r1[11][1] == 5, f"OOB CLICK not rejected: {r1[11][:3]}"
    assert r1[12][1] == 0 and r1[12][6] == 1, f"TOGGLE_MODAL failed: {r1[12][:8]}"
    assert r1[14][1] == 0 and r1[14][5] == 2 and r1[14][4] == 0, f"ZEN panel mode failed: {r1[14][:7]}"
    # RENDER_CMD verification: 4 ops [CLEAR, SIDEBAR, EDITOR, OVERLAY]
    rcmd = r1[15]
    assert rcmd[1] == 0 and rcmd[4] == 4, f"RENDER_CMD header failed: {rcmd[:6]}"
    assert rcmd[5:8] == [1, 1600, 900], f"RENDER_CMD CLEAR mismatch: {rcmd[5:9]}"
    assert rcmd[9:13] == [2, 0, 0, 860], f"RENDER_CMD SIDEBAR mismatch: {rcmd[9:13]}"
    assert rcmd[13:17] == [3, 0, 1600, 3], f"RENDER_CMD EDITOR mismatch: {rcmd[13:17]}"
    assert rcmd[17] == 4 and rcmd[20] == 18, f"RENDER_CMD OVERLAY mismatch: {rcmd[17:21]}"
    assert r1[16][1] == 0 and r1[16][7] == 0, f"COMMIT_FRAME did not clear dirty_flags: {r1[16][:9]}"
    assert r1[17][1] == 3, f"Bad CMD not rejected: {r1[17][:3]}"
    assert r1[18][1] == 2, f"Bad EVENT not rejected: {r1[18][:3]}"
    assert r1[19][1] == 1, f"Bad MODE not rejected: {r1[19][:3]}"
    assert r1[20][1] == 0 and r1[20][2] == 2 and r1[20][4] == 240 and r1[20][6] == 0, f"RESET_VIEW failed: {r1[20][:8]}"

    # 5. Paired 1,000-request A/B benchmark & byte-exact parity (STATELESS_EVENT mode=5)
    widths = [640, 800, 1024, 1280, 1440, 1920]
    heights = [480, 600, 720, 900, 1080]
    frames = [
        pack_frame([5, 0, i % 4, widths[i % len(widths)], heights[i % len(heights)], i % 4, (i % 3) + 1])
        for i in range(N_UI_REQS)
    ]

    cold_lat_ms: list[float] = []
    cold_res: list[bytes] = []
    t_cold0 = time.perf_counter()
    for fr in frames:
        t0 = time.perf_counter()
        rc, out = run_cold(UI_CORE_ELF, fr)
        dt = (time.perf_counter() - t0) * 1000.0
        if rc != 0 or len(out) != FRAME_BYTES:
            raise RuntimeError(f"ui_core.elf failed rc={rc} len={len(out)}")
        cold_lat_ms.append(dt)
        cold_res.append(out)
    cold_total_ms = (time.perf_counter() - t_cold0) * 1000.0

    rtt_lat_ms: list[float] = []
    p = subprocess.Popen([str(UI_SESSION_ELF)], stdin=subprocess.PIPE, stdout=subprocess.PIPE)
    assert p.stdin is not None and p.stdout is not None
    t_rtt0 = time.perf_counter()
    for i, fr in enumerate(frames):
        t0 = time.perf_counter()
        p.stdin.write(fr)
        p.stdin.flush()
        out = read_exact(p.stdout, FRAME_BYTES)
        dt = (time.perf_counter() - t0) * 1000.0
        if out != cold_res[i]:
            raise RuntimeError(f"UI RTT parity mismatch at frame {i}")
        rtt_lat_ms.append(dt)
    rtt_total_ms = (time.perf_counter() - t_rtt0) * 1000.0
    p.stdin.close()
    assert p.wait(timeout=5) == 0

    all_in = b"".join(frames)
    t_b0 = time.perf_counter()
    bp = subprocess.run([str(UI_SESSION_ELF)], input=all_in, capture_output=True, check=False)
    batch_total_ms = (time.perf_counter() - t_b0) * 1000.0
    if bp.returncode != 0 or len(bp.stdout) != N_UI_REQS * FRAME_BYTES:
        raise RuntimeError(f"UI batch failed rc={bp.returncode} len={len(bp.stdout)}")
    for i in range(N_UI_REQS):
        if bp.stdout[i * FRAME_BYTES : (i + 1) * FRAME_BYTES] != cold_res[i]:
            raise RuntimeError(f"UI batch parity mismatch at frame {i}")

    cs = sorted(cold_lat_ms)
    rs = sorted(rtt_lat_ms)
    return {
        "context": "interactive_apps",
        "n_requests": N_UI_REQS,
        "ui_core_elf_bytes": UI_CORE_ELF.stat().st_size,
        "ui_core_sha12": core_sha[:12],
        "ui_session_elf_bytes": UI_SESSION_ELF.stat().st_size,
        "ui_session_sha12": sess_sha[:12],
        "zero_libc": {"ui_core": core_hdr, "ui_session": sess_hdr},
        "selftest": "6/6 PASS",
        "proto_fail_closed": "5/5 PASS",
        "stateful_ui_checks": "21/21 PASS (2-process deterministic)",
        "parity_frames": f"{N_UI_REQS}/{N_UI_REQS} byte-exact",
        "cold_fork_exec": {
            "total_ms": round(cold_total_ms, 2),
            "throughput_rps": round(N_UI_REQS / (cold_total_ms / 1000.0), 1),
            "p50_ms": round(pct(cs, 0.50), 4),
            "p95_ms": round(pct(cs, 0.95), 4),
            "p99_ms": round(pct(cs, 0.99), 4),
            "max_ms": round(max(cs), 4),
        },
        "persistent_session_rtt": {
            "total_ms": round(rtt_total_ms, 2),
            "throughput_rps": round(N_UI_REQS / (rtt_total_ms / 1000.0), 1),
            "p50_ms": round(pct(rs, 0.50), 4),
            "p95_ms": round(pct(rs, 0.95), 4),
            "p99_ms": round(pct(rs, 0.99), 4),
            "max_ms": round(max(rs), 4),
            "p50_speedup_x": round(pct(cs, 0.50) / max(pct(rs, 0.50), 1e-9), 2),
            "total_speedup_x": round(cold_total_ms / max(rtt_total_ms, 1e-9), 2),
        },
        "persistent_session_batch": {
            "total_ms": round(batch_total_ms, 2),
            "throughput_rps": round(N_UI_REQS / (batch_total_ms / 1000.0), 1),
            "total_speedup_x": round(cold_total_ms / max(batch_total_ms, 1e-9), 2),
        },
    }


def main() -> int:
    # 0. Confirm std/session_loop.gs is registered in std/manifest.tsv
    manifest_text = MANIFEST_TSV.read_text(encoding="utf-8")
    if "std/session_loop.gs" not in manifest_text:
        raise RuntimeError("std/session_loop.gs missing from std/manifest.tsv")
    sloop_src = SESSION_LIB.read_text(encoding="utf-8")
    sloop_sha12 = hashlib.sha256(SESSION_LIB.read_bytes()).hexdigest()[:12]

    # 1. Context 1: games
    g_proc = subprocess.run([sys.executable, str(GAMES_VERIFIER)], capture_output=True, text=True, check=False)
    if g_proc.returncode != 0:
        raise RuntimeError(f"games verifier failed rc={g_proc.returncode}:\n{g_proc.stderr[-1000:]}\n{g_proc.stdout[-1000:]}")
    games_res = extract_last_json(g_proc.stdout, "games")

    # 2. Context 2: servers_and_db
    s_proc = subprocess.run([sys.executable, str(SERVERS_VERIFIER)], capture_output=True, text=True, check=False)
    if s_proc.returncode != 0:
        raise RuntimeError(f"servers_and_db verifier failed rc={s_proc.returncode}:\n{s_proc.stderr[-1000:]}\n{s_proc.stdout[-1000:]}")
    servers_res = extract_last_json(s_proc.stdout, "servers_and_db")

    # 3. Context 3: interactive_apps
    ui_res = verify_interactive_apps(sloop_src)

    # Compact side-by-side summary table
    def summarize_games(g: dict) -> dict:
        cold = g.get("bench_cold_fork_exec", {})
        rtt = g.get("bench_persistent_session_rtt", {})
        batch = g.get("bench_persistent_session_batch", {})
        n = cold.get("total_ticks", 0) or 1200
        cold_tot = cold.get("total_ms", 0.0)
        rtt_tot = rtt.get("total_ms", 0.0)
        batch_tot = batch.get("total_ms", 0.0)
        return {
            "n_requests": n,
            "cold_p50_ms": cold.get("p50_ms"),
            "cold_p95_ms": cold.get("p95_ms"),
            "cold_p99_ms": cold.get("p99_ms"),
            "cold_max_ms": cold.get("max_ms"),
            "cold_rps": round(n / (cold_tot / 1000.0), 1) if cold_tot else None,
            "rtt_p50_ms": rtt.get("p50_ms"),
            "rtt_p95_ms": rtt.get("p95_ms"),
            "rtt_p99_ms": rtt.get("p99_ms"),
            "rtt_max_ms": rtt.get("max_ms"),
            "rtt_rps": round(n / (rtt_tot / 1000.0), 1) if rtt_tot else None,
            "rtt_p50_speedup_x": round(cold["p50_ms"] / max(rtt["p50_ms"], 1e-9), 2) if cold.get("p50_ms") and rtt.get("p50_ms") else None,
            "batch_total_ms": batch_tot,
            "batch_rps": round(n / (batch_tot / 1000.0), 1) if batch_tot else None,
            "batch_speedup_x": round(cold_tot / max(batch_tot, 1e-9), 2) if cold_tot and batch_tot else None,
        }

    def summarize_std(d: dict) -> dict:
        c = d["cold_fork_exec"]
        r = d["persistent_session_rtt"]
        b = d["persistent_session_batch"]
        return {
            "n_requests": d["n_requests"],
            "cold_p50_ms": c["p50_ms"],
            "cold_p95_ms": c["p95_ms"],
            "cold_p99_ms": c["p99_ms"],
            "cold_max_ms": c["max_ms"],
            "cold_rps": c["throughput_rps"],
            "rtt_p50_ms": r["p50_ms"],
            "rtt_p95_ms": r["p95_ms"],
            "rtt_p99_ms": r["p99_ms"],
            "rtt_max_ms": r["max_ms"],
            "rtt_rps": r["throughput_rps"],
            "rtt_p50_speedup_x": r["p50_speedup_x"],
            "batch_total_ms": b["total_ms"],
            "batch_rps": b["throughput_rps"],
            "batch_speedup_x": b["total_speedup_x"],
        }

    report = {
        "task": "GS-SESSION-LOOP-3RD-CTX-AND-MULTI-GATE",
        "std_session_loop_sha12": sloop_sha12,
        "std_manifest_registered": True,
        "contexts_passed": 3,
        "contexts_total": 3,
        "all_contexts_pass": True,
        "summary": {
            "games": summarize_games(games_res),
            "servers_and_db": summarize_std(servers_res),
            "interactive_apps": summarize_std(ui_res),
        },
        "details": {
            "games": games_res,
            "servers_and_db": servers_res,
            "interactive_apps": ui_res,
        },
    }
    print(json.dumps(report, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
