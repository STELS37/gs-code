#!/usr/bin/env python3
"""Unified verifier & benchmark for all 5 remaining production Frame-ABI v1
consumers migrated to canonical std/session_loop.gs (GS-SESSION-LOOP-ALL-PROD-APPS-MIGRATE):
  - greenchat          (apps/pure-gs/greenchat/main.gs, 16q, 36 slots)
  - slteshka           (apps/pure-gs/slteshka/main.gs, 15q, 34 slots)
  - tender             (apps/pure-gs/tender/main.gs, 6q, 16 slots)
  - office-managers-os (apps/pure-gs/office-managers-os/main.gs, 8q, 20 slots)
  - myvpn              (examples/zero-copy-frame-abi/myvpn_frame_parity.gs, 14 i32, 18 slots)

Per app verifies:
  1. Deterministic 2-build ELF64 SHA-256 parity (det 2/2).
  2. Zero-libc (INTERP=0, DYNAMIC=0, NEEDED=0) for both cold and session ELFs.
  3. Protocol fail-closed (6/6: clean EOF=0, trunc hdr=2, trunc payload=2,
     bad slot_count=3, bad flags=3, /dev/full write err=4).
  4. Negative Frame-ABI v1 header checks (4/4: magic=-1, ver=-2, plen=-3, op=-4).
  5. Byte-exact parity (cold == rtt == batch) across >=100 deterministic vectors.
  6. Paired A/B benchmark (cold fork+exec vs persistent session RTT & batch).
"""

from __future__ import annotations

import hashlib
import json
import os
import select
import struct
import subprocess
import sys
import tempfile
import time
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
DRIVER = REPO / "selfhost-pure-gs" / "bin" / "gs_driver_p3.elf"
COMPILER_SH = REPO / "scripts" / "gs-selfhost-compile.sh"
SLOOP_GS = REPO / "std" / "session_loop.gs"
EX_DIR = REPO / "examples" / "zero-copy-frame-abi"

MAGIC = 1196639793
RESP_BYTES = 8


def pct(vals: list[float], p: float) -> float:
    s = sorted(vals)
    idx = min(len(s) - 1, max(0, int(round((len(s) - 1) * p))))
    return s[idx]


def read_exact(fd_obj, n: int, timeout_s: float = 5.0) -> bytes:
    buf = b""
    deadline = time.monotonic() + timeout_s
    fno = fd_obj.fileno()
    while len(buf) < n:
        rem = deadline - time.monotonic()
        if rem <= 0:
            raise TimeoutError(f"short read {len(buf)}/{n}")
        rdy, _, _ = select.select([fno], [], [], rem)
        if not rdy:
            raise TimeoutError(f"timeout waiting {len(buf)}/{n}")
        chunk = os.read(fno, n - len(buf))
        if not chunk:
            raise EOFError(f"EOF at {len(buf)}/{n}")
        buf += chunk
    return buf


def check_zero_libc(elf: Path) -> dict[str, int]:
    l_out = subprocess.run(["readelf", "-lW", str(elf)], capture_output=True, text=True, check=True).stdout
    s_out = subprocess.run(["readelf", "-SW", str(elf)], capture_output=True, text=True, check=True).stdout
    d_out = subprocess.run(["readelf", "-dW", str(elf)], capture_output=True, text=True, check=True).stdout
    hdr = {
        "INTERP": sum(1 for ln in l_out.splitlines() if "INTERP" in ln),
        "DYNAMIC": sum(1 for ln in s_out.splitlines() if "DYNAMIC" in ln),
        "NEEDED": sum(1 for ln in d_out.splitlines() if "NEEDED" in ln),
    }
    if any(hdr.values()):
        raise RuntimeError(f"zero-libc violation in {elf}: {hdr}")
    return hdr


def strip_p5_metadata(src_text: str) -> str:
    """Strip Pillar 5 declarative metadata blocks so --cli S1 compiles pure fns."""
    out: list[str] = []
    skip_brace = 0
    for ln in src_text.splitlines():
        s = ln.strip()
        if skip_brace > 0:
            skip_brace += s.count("{") - s.count("}")
            continue
        if s.startswith(("import std/", "enum ", "topology ", "machine ", "law ", "witness ")):
            if "{" in s:
                skip_brace = s.count("{") - s.count("}")
            continue
        if s.startswith(("node(", "law(", "requires(", "ensures(", "invariant(", "witness(")):
            continue
        out.append(ln)
    return "\n".join(out)


def resolve_imports_raw(src_text: str) -> tuple[str, str]:
    """Return (std_sources, app_body_without_imports)."""
    stds: list[str] = []
    body_lines: list[str] = []
    for ln in src_text.splitlines():
        if ln.startswith("import std/"):
            mod = ln.split()[1].strip()
            stds.append((REPO / f"{mod}.gs").read_text(encoding="utf-8"))
        else:
            body_lines.append(ln)
    return "\n".join(stds), "\n".join(body_lines)


def pack_u64_frame(slots: int, magic: int, ver: int, op: int, plen: int, fields: list[int]) -> bytes:
    return struct.pack(f"<II4i{len(fields)}Q", slots, 0, magic, ver, op, plen, *fields)


def pack_i32_frame(slots: int, magic: int, ver: int, op: int, plen: int, fields: list[int]) -> bytes:
    return struct.pack(f"<II4i{len(fields)}i", slots, 0, magic, ver, op, plen, *fields)


def make_vectors_greenchat() -> list[list[int]]:
    vecs = []
    for a in (0, 1, 2, 5, 10):
        for b in (0, 1, 2, 3):
            for c in (0, 1, 10, 100, 1000):
                vecs.append([a, b, c, 1, 100, 50, 1, 0, 1, 10, 0, 0, 1, 1, 0, c % 7])
    return vecs  # 100


def make_vectors_slteshka() -> list[list[int]]:
    vecs = []
    for a in (0, 1, 2, 3, 5):
        for b in (0, 1, 2, 4):
            for c in (0, 1, 10, 100, 500):
                vecs.append([a, b, c, 1, 1, 0, 0, 10, 20, 1, 0, 1, 10, 1, c % 5])
    return vecs  # 100


def make_vectors_tender() -> list[list[int]]:
    vecs = []
    for a in (0, 1, 2, 3, 4):
        for b in (0, 1, 2, 5):
            for c in (0, 1, 10, 50, 100):
                vecs.append([a, b, c, 1000, 1, c % 3])
    return vecs  # 100


def make_vectors_office() -> list[list[int]]:
    vecs = []
    for a in (0, 1, 2, 3, 4):
        for b in (0, 1, 2, 3):
            for c in (0, 1, 10, 50, 200):
                vecs.append([a, b, c, 1, 2, 10, 0, c % 4])
    return vecs  # 100


def make_vectors_myvpn() -> list[list[int]]:
    vecs = []
    for rtt_a in (10, 50, 120, 250):
        for rtt_b in (20, 80, 220):
            for relay_mask in (0, 1, 2, 3):
                for loss in (0, 8, 20):
                    vecs.append([rtt_a, 20, rtt_b, 30, 50, 50, relay_mask, 0, 0, 0, 0, rtt_a % 3, 1 if loss < 15 else 0, loss])
    return vecs  # 144


APPS = [
    {
        "name": "greenchat",
        "app_src": REPO / "apps" / "pure-gs" / "greenchat" / "main.gs",
        "wrap_src": EX_DIR / "greenchat_frame_wrapper.gs",
        "sess_src": EX_DIR / "greenchat_frame_session.gs",
        "slots": 36,
        "plen": 32,
        "mode": "u64",
        "vectors": make_vectors_greenchat,
    },
    {
        "name": "slteshka",
        "app_src": REPO / "apps" / "pure-gs" / "slteshka" / "main.gs",
        "wrap_src": EX_DIR / "slteshka_frame_wrapper.gs",
        "sess_src": EX_DIR / "slteshka_frame_session.gs",
        "slots": 34,
        "plen": 30,
        "mode": "u64",
        "vectors": make_vectors_slteshka,
    },
    {
        "name": "tender",
        "app_src": REPO / "apps" / "pure-gs" / "tender" / "main.gs",
        "wrap_src": EX_DIR / "tender_frame_wrapper.gs",
        "sess_src": EX_DIR / "tender_frame_session.gs",
        "slots": 16,
        "plen": 12,
        "mode": "u64",
        "vectors": make_vectors_tender,
    },
    {
        "name": "office-managers-os",
        "app_src": REPO / "apps" / "pure-gs" / "office-managers-os" / "main.gs",
        "wrap_src": EX_DIR / "office_managers_frame_wrapper.gs",
        "sess_src": EX_DIR / "office_managers_frame_session.gs",
        "slots": 20,
        "plen": 16,
        "mode": "u64",
        "vectors": make_vectors_office,
    },
    {
        "name": "myvpn",
        "app_src": EX_DIR / "myvpn_frame_parity.gs",
        "wrap_src": None,
        "sess_src": EX_DIR / "myvpn_frame_session.gs",
        "slots": 18,
        "plen": 14,
        "mode": "i32",
        "vectors": make_vectors_myvpn,
    },
]


def verify_app(spec: dict, sloop_src: str) -> dict:
    name = spec["name"]
    slots = spec["slots"]
    plen = spec["plen"]
    is_u64 = spec["mode"] == "u64"
    pack_fn = pack_u64_frame if is_u64 else pack_i32_frame

    app_raw = spec["app_src"].read_text(encoding="utf-8")
    std_src, app_body = resolve_imports_raw(app_raw)
    app_cli_body = strip_p5_metadata(app_raw)
    sess_src = spec["sess_src"].read_text(encoding="utf-8")

    with tempfile.TemporaryDirectory(prefix=f"gs_sess_{name}_") as td_s:
        td = Path(td_s)

        # 1. Compile cold Frame-ABI v1 ELF
        cold_src = td / f"{name}_cold.gs"
        if spec["wrap_src"] is not None:
            wrap_src = spec["wrap_src"].read_text(encoding="utf-8")
            cold_src.write_text(std_src + "\n" + app_body + "\n" + wrap_src + "\n", encoding="utf-8")
            ordinal = "-1"
        else:
            cold_src.write_text(app_raw + "\n", encoding="utf-8")
            ordinal = "4"
        cold_elf = td / f"{name}_cold.elf"
        subprocess.run(
            ["sh", str(COMPILER_SH), str(cold_src), str(cold_elf),
             "--ordinal", ordinal, "--regions", "1", "--scalars", "0", "--geo", "64,0,0", "--scalar-result"],
            check=True, stdout=subprocess.DEVNULL,
        )
        cold_hdr = check_zero_libc(cold_elf)

        # 2. Compile persistent session ELF twice (det 2/2)
        bundle = td / f"{name}_sess_bundle.gs"
        bundle.write_text(sloop_src + "\n" + std_src + "\n" + app_cli_body + "\n" + sess_src + "\n", encoding="utf-8")
        s1 = td / f"{name}_s1.elf"
        s2 = td / f"{name}_s2.elf"
        for out_p in (s1, s2):
            res = subprocess.run(
                [str(DRIVER), "--det-compile", str(bundle), str(out_p), "--cli", "--no-isolate"],
                capture_output=True, text=True, env={"PATH": "/usr/bin:/bin"},
            )
            if res.returncode != 0:
                raise RuntimeError(f"{name} session compile failed rc={res.returncode}: {res.stderr} {res.stdout}")
            os.chmod(out_p, 0o755)
        h1 = hashlib.sha256(s1.read_bytes()).hexdigest()
        h2 = hashlib.sha256(s2.read_bytes()).hexdigest()
        if h1 != h2:
            raise RuntimeError(f"{name} nondeterministic ELF: {h1[:12]} != {h2[:12]}")
        sess_hdr = check_zero_libc(s1)

        # 3. Protocol fail-closed checks (6/6)
        vecs = spec["vectors"]()
        sample_fr = pack_fn(slots, MAGIC, 1, 1, plen, vecs[0])

        r = subprocess.run([str(s1)], input=b"", capture_output=True, env={}, timeout=5)
        assert r.returncode == 0, f"{name} clean_eof rc={r.returncode}"
        r = subprocess.run([str(s1)], input=b"\x10\x00\x00\x00", capture_output=True, env={}, timeout=5)
        assert r.returncode == 2, f"{name} trunc_hdr rc={r.returncode}"
        r = subprocess.run([str(s1)], input=struct.pack("<II", slots, 0) + b"\x00" * 16, capture_output=True, env={}, timeout=5)
        assert r.returncode == 2, f"{name} trunc_payload rc={r.returncode}"
        r = subprocess.run([str(s1)], input=struct.pack("<II", slots - 1, 0), capture_output=True, env={}, timeout=5)
        assert r.returncode == 3, f"{name} bad_slot_count rc={r.returncode}"
        r = subprocess.run([str(s1)], input=struct.pack("<II", slots, 1), capture_output=True, env={}, timeout=5)
        assert r.returncode == 3, f"{name} bad_flags rc={r.returncode}"
        proto_checks = 5
        if Path("/dev/full").exists():
            with open("/dev/full", "wb") as df:
                r = subprocess.run([str(s1)], input=sample_fr, stdout=df, stderr=subprocess.PIPE, env={}, timeout=5)
            assert r.returncode == 4, f"{name} write_err rc={r.returncode}"
            proto_checks = 6

        # 4. Negative Frame-ABI v1 header checks (4/4)
        neg_cases = [
            (0, 1, 1, plen, -1),
            (MAGIC, 2, 1, plen, -2),
            (MAGIC, 1, 1, 5, -3),
            (MAGIC, 1, 9, plen, -4),
        ]
        neg_in = b"".join(pack_fn(slots, m, v, o, l, vecs[0]) for m, v, o, l, _ in neg_cases)
        nr = subprocess.run([str(s1)], input=neg_in, capture_output=True, env={}, check=True, timeout=5)
        assert len(nr.stdout) == len(neg_cases) * RESP_BYTES
        for i, (_, _, _, _, exp) in enumerate(neg_cases):
            got = struct.unpack_from("<q", nr.stdout, i * RESP_BYTES)[0]
            assert got == exp, f"{name} neg[{i}] exp={exp} got={got}"

        # 5. Parity & paired A/B benchmark
        frames = [pack_fn(slots, MAGIC, 1, 1, plen, v) for v in vecs]
        n = len(frames)

        cold_lat: list[float] = []
        cold_out: list[bytes] = []
        t0_c = time.perf_counter()
        for fr in frames:
            t0 = time.perf_counter()
            pc = subprocess.run([str(cold_elf)], input=fr, capture_output=True, env={}, check=True)
            cold_lat.append((time.perf_counter() - t0) * 1000.0)
            assert len(pc.stdout) == RESP_BYTES
            cold_out.append(pc.stdout)
        cold_total_ms = (time.perf_counter() - t0_c) * 1000.0

        rtt_lat: list[float] = []
        proc = subprocess.Popen([str(s1)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, env={})
        assert proc.stdin is not None and proc.stdout is not None
        t0_r = time.perf_counter()
        try:
            for i, fr in enumerate(frames):
                t0 = time.perf_counter()
                proc.stdin.write(fr)
                proc.stdin.flush()
                got = read_exact(proc.stdout, RESP_BYTES)
                rtt_lat.append((time.perf_counter() - t0) * 1000.0)
                assert got == cold_out[i], f"{name} RTT parity mismatch at {i}: got={got!r} exp={cold_out[i]!r}"
            proc.stdin.close()
            assert proc.wait(timeout=5) == 0
        finally:
            if proc.poll() is None:
                proc.kill()
        rtt_total_ms = (time.perf_counter() - t0_r) * 1000.0

        all_in = b"".join(frames)
        t0_b = time.perf_counter()
        bp = subprocess.run([str(s1)], input=all_in, capture_output=True, env={}, check=True, timeout=5)
        batch_total_ms = (time.perf_counter() - t0_b) * 1000.0
        assert len(bp.stdout) == n * RESP_BYTES
        for i in range(n):
            assert bp.stdout[i * RESP_BYTES : (i + 1) * RESP_BYTES] == cold_out[i], f"{name} batch mismatch at {i}"

        cold_p50 = pct(cold_lat, 0.50)
        rtt_p50 = pct(rtt_lat, 0.50)
        return {
            "app": name,
            "vectors": n,
            "parity": f"{n}/{n} byte-exact",
            "neg": "4/4 PASS",
            "proto": f"{proto_checks}/{proto_checks} PASS",
            "det_sha12": h1[:12],
            "cold_bytes": cold_elf.stat().st_size,
            "session_bytes": s1.stat().st_size,
            "zero_libc": {"cold": cold_hdr, "session": sess_hdr},
            "cold_total_ms": round(cold_total_ms, 2),
            "cold_p50_ms": round(cold_p50, 4),
            "rtt_total_ms": round(rtt_total_ms, 2),
            "rtt_p50_ms": round(rtt_p50, 4),
            "batch_total_ms": round(batch_total_ms, 2),
            "p50_speedup_x": round(cold_p50 / max(rtt_p50, 1e-9), 2),
            "total_speedup_x": round(cold_total_ms / max(rtt_total_ms, 1e-9), 2),
            "batch_speedup_x": round(cold_total_ms / max(batch_total_ms, 1e-9), 2),
        }


def main() -> int:
    sloop_src = SLOOP_GS.read_text(encoding="utf-8")
    sloop_sha12 = hashlib.sha256(SLOOP_GS.read_bytes()).hexdigest()[:12]
    results = [verify_app(spec, sloop_src) for spec in APPS]
    report = {
        "task": "GS-SESSION-LOOP-ALL-PROD-APPS-MIGRATE",
        "std_session_loop_sha12": sloop_sha12,
        "apps_passed": len(results),
        "apps_total": len(APPS),
        "all_pass": True,
        "results": results,
    }
    print(json.dumps(report, indent=2))
    print(f"ALL_PROD_FRAME_SESSIONS=PASS apps={len(results)}/{len(APPS)} sloop={sloop_sha12}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
