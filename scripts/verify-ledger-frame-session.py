#!/usr/bin/env python3
"""Verify & benchmark real production consumer apps/pure-gs/ledger/main.gs
wired to canonical std/session_loop.gs (GS-SESSION-LOOP-CI-AND-REAL-CONSUMER-WIRE).

Verifies:
  1. Deterministic 2-build ELF64 SHA-256 parity and zero-libc (INTERP/DYNAMIC/NEEDED=0).
  2. Fail-closed session protocol checks (clean EOF=0, trunc hdr=2, trunc payload=2,
     bad slot_count=3, bad flags=3, write err /dev/full=4).
  3. 4/4 negative Frame-ABI v1 header validation parity (-1 magic, -2 ver, -3 plen, -4 op).
  4. 120/120 exact parity vectors (same matrix as test_ledger_parity.sh):
     scalar ld_ref.elf == cold Frame-ABI ld_frame.elf == persistent session RTT == batch.
  5. Paired A/B speed benchmark (cold fork+exec per call vs persistent session RTT & batch)
     on the 120 canonical parity vectors.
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
MATH_GS = REPO / "std" / "math.gs"
LEDGER_GS = REPO / "apps" / "pure-gs" / "ledger" / "main.gs"
WRAP_GS = REPO / "examples" / "zero-copy-frame-abi" / "ledger_frame_wrapper.gs"
SESS_GS = REPO / "examples" / "zero-copy-frame-abi" / "ledger_frame_session.gs"

MAGIC = 1196639793
SLOTS = 34
PAYLOAD_BYTES = SLOTS * 4  # 136 bytes
RESP_BYTES = 8  # signed i64 LE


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


def pack_frame_req(magic: int, ver: int, op: int, plen: int, fields15: list[int]) -> bytes:
    assert len(fields15) == 15
    return struct.pack("<II4i15Q", SLOTS, 0, magic, ver, op, plen, *fields15)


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


def main() -> int:
    ledger_raw = LEDGER_GS.read_text(encoding="utf-8")
    ledger_body = "\n".join(
        ln for ln in ledger_raw.splitlines()
        if not ln.startswith("import std/")
    )
    ledger_cli_body = strip_p5_metadata(ledger_raw)
    math_src = MATH_GS.read_text(encoding="utf-8")
    sloop_src = SLOOP_GS.read_text(encoding="utf-8")
    wrap_src = WRAP_GS.read_text(encoding="utf-8")
    sess_src = SESS_GS.read_text(encoding="utf-8")

    with tempfile.TemporaryDirectory(prefix="gs_ledger_sess_") as td_s:
        td = Path(td_s)

        # 1. Compile scalar ref ELF (15q -> 8B)
        ref_src = td / "ld_ref.gs"
        ref_src.write_text(math_src + "\n" + ledger_body + "\n", encoding="utf-8")
        ref_elf = td / "ld_ref.elf"
        subprocess.run(
            ["sh", str(COMPILER_SH), str(ref_src), str(ref_elf),
             "--ordinal", "-1", "--regions", "0", "--scalars", "15", "--scalar-result"],
            check=True, stdout=subprocess.DEVNULL,
        )
        check_zero_libc(ref_elf)

        # 2. Compile cold Frame-ABI v1 ELF (34 slots -> 8B)
        cold_src = td / "ld_cold.gs"
        cold_src.write_text(math_src + "\n" + ledger_body + "\n" + wrap_src + "\n", encoding="utf-8")
        cold_elf = td / "ld_cold.elf"
        subprocess.run(
            ["sh", str(COMPILER_SH), str(cold_src), str(cold_elf),
             "--ordinal", "-1", "--regions", "1", "--scalars", "0", "--geo", "64,0,0", "--scalar-result"],
            check=True, stdout=subprocess.DEVNULL,
        )
        cold_hdr = check_zero_libc(cold_elf)

        # 3. Compile persistent session ELF twice for determinism check
        bundle_src = td / "ld_sess_bundle.gs"
        bundle_src.write_text(sloop_src + "\n" + math_src + "\n" + ledger_cli_body + "\n" + sess_src + "\n", encoding="utf-8")
        s1 = td / "ld_sess_s1.elf"
        s2 = td / "ld_sess_s2.elf"
        for out_p in (s1, s2):
            res = subprocess.run(
                [str(DRIVER), "--det-compile", str(bundle_src), str(out_p), "--cli", "--no-isolate"],
                capture_output=True, text=True, env={"PATH": "/usr/bin:/bin"},
            )
            if res.returncode != 0:
                raise RuntimeError(f"session compile failed rc={res.returncode}: {res.stderr} {res.stdout}")
            os.chmod(out_p, 0o755)
        h1 = hashlib.sha256(s1.read_bytes()).hexdigest()
        h2 = hashlib.sha256(s2.read_bytes()).hexdigest()
        if h1 != h2:
            raise RuntimeError(f"nondeterministic session ELF: {h1[:12]} != {h2[:12]}")
        sess_hdr = check_zero_libc(s1)

        # 4. Fail-closed session protocol checks (6/6)
        r = subprocess.run([str(s1)], input=b"", capture_output=True, env={}, timeout=5)
        assert r.returncode == 0, f"clean_eof rc={r.returncode}"
        r = subprocess.run([str(s1)], input=b"\x22\x00\x00\x00", capture_output=True, env={}, timeout=5)
        assert r.returncode == 2, f"trunc_hdr rc={r.returncode}"
        r = subprocess.run([str(s1)], input=struct.pack("<II", SLOTS, 0) + b"\x00" * 64, capture_output=True, env={}, timeout=5)
        assert r.returncode == 2, f"trunc_payload rc={r.returncode}"
        r = subprocess.run([str(s1)], input=struct.pack("<II", SLOTS - 1, 0), capture_output=True, env={}, timeout=5)
        assert r.returncode == 3, f"bad_slot_count rc={r.returncode}"
        r = subprocess.run([str(s1)], input=struct.pack("<II", SLOTS, 1), capture_output=True, env={}, timeout=5)
        assert r.returncode == 3, f"bad_flags rc={r.returncode}"
        sample_fields = [1, 1, 0, 1, 3, 0, 0, 100, 100, 1, 1, 1, 10, 1, 0]
        raw_sample = pack_frame_req(MAGIC, 1, 1, 30, sample_fields)
        proto_checks = 5
        if Path("/dev/full").exists():
            with open("/dev/full", "wb") as df:
                r = subprocess.run([str(s1)], input=raw_sample, stdout=df, stderr=subprocess.PIPE, env={}, timeout=5)
            assert r.returncode == 4, f"write_err rc={r.returncode}"
            proto_checks = 6

        # 5. Negative Frame-ABI v1 header checks (4/4)
        neg_cases = [
            (0, 1, 1, 30, -1),
            (MAGIC, 2, 1, 30, -2),
            (MAGIC, 1, 1, 5, -3),
            (MAGIC, 1, 9, 30, -4),
        ]
        neg_in = b"".join(pack_frame_req(m, v, o, l, sample_fields) for m, v, o, l, _ in neg_cases)
        nr = subprocess.run([str(s1)], input=neg_in, capture_output=True, env={}, check=True, timeout=5)
        assert len(nr.stdout) == len(neg_cases) * RESP_BYTES
        for i, (m, v, o, l, exp) in enumerate(neg_cases):
            got = struct.unpack_from("<q", nr.stdout, i * RESP_BYTES)[0]
            assert got == exp, f"neg[{i}] exp={exp} got={got}"

        # 6. Canonical 120 parity vectors (exact matrix from test_ledger_parity.sh)
        vectors: list[list[int]] = []
        for rt in (0, 1, 2, 5, 99):
            for st, fl in ((1, 3), (0, 3), (1, 1), (1, 0)):
                for seq, pseq, dd, mdd, anc in ((1, 0, 1, 10, 1), (5, 4, 3, 10, 4), (10, 9, 12, 10, 10)):
                    for p14 in (0, 1000000):
                        vectors.append([rt, seq, pseq, st, fl, 0, 0, 100, 100, 1, 1, dd, mdd, anc, p14])
        assert len(vectors) == 120

        frames = [pack_frame_req(MAGIC, 1, 1, 30, v) for v in vectors]

        # Scalar ref (120 calls)
        ref_out: list[bytes] = []
        for v in vectors:
            pr = subprocess.run([str(ref_elf)], input=struct.pack("<15Q", *v), capture_output=True, env={}, check=True)
            assert len(pr.stdout) == RESP_BYTES
            ref_out.append(pr.stdout)

        # BEFORE: cold fork+exec Frame-ABI v1 (120 calls)
        cold_lat: list[float] = []
        cold_out: list[bytes] = []
        t0_all = time.perf_counter()
        for i, fr in enumerate(frames):
            t0 = time.perf_counter()
            pc = subprocess.run([str(cold_elf)], input=fr, capture_output=True, env={}, check=True)
            cold_lat.append((time.perf_counter() - t0) * 1000.0)
            assert pc.stdout == ref_out[i], f"cold vs ref mismatch at {i}"
            cold_out.append(pc.stdout)
        cold_total_ms = (time.perf_counter() - t0_all) * 1000.0

        # AFTER (1): persistent session RTT (120 sequential frame round-trips)
        rtt_lat: list[float] = []
        proc = subprocess.Popen([str(s1)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, env={})
        assert proc.stdin is not None and proc.stdout is not None
        t0_rtt = time.perf_counter()
        try:
            for i, fr in enumerate(frames):
                t0 = time.perf_counter()
                proc.stdin.write(fr)
                proc.stdin.flush()
                got = read_exact(proc.stdout, RESP_BYTES)
                rtt_lat.append((time.perf_counter() - t0) * 1000.0)
                assert got == ref_out[i], f"session RTT mismatch at {i}"
            proc.stdin.close()
            assert proc.wait(timeout=5) == 0
        finally:
            if proc.poll() is None:
                proc.kill()
        rtt_total_ms = (time.perf_counter() - t0_rtt) * 1000.0

        # AFTER (2): persistent session batch (120 frames pipelined)
        all_in = b"".join(frames)
        t0_b = time.perf_counter()
        bp = subprocess.run([str(s1)], input=all_in, capture_output=True, env={}, check=True, timeout=5)
        batch_total_ms = (time.perf_counter() - t0_b) * 1000.0
        assert len(bp.stdout) == len(frames) * RESP_BYTES
        for i in range(len(frames)):
            assert bp.stdout[i * RESP_BYTES : (i + 1) * RESP_BYTES] == ref_out[i], f"batch mismatch at {i}"

        n = len(frames)
        cold_p50 = pct(cold_lat, 0.50)
        rtt_p50 = pct(rtt_lat, 0.50)
        report = {
            "consumer": "examples/zero-copy-frame-abi/ledger_frame_session.gs",
            "production_target": "apps/pure-gs/ledger/main.gs",
            "std_session_loop_sha12": hashlib.sha256(SLOOP_GS.read_bytes()).hexdigest()[:12],
            "cold_elf_bytes": cold_elf.stat().st_size,
            "session_elf_bytes": s1.stat().st_size,
            "session_det_sha12": h1[:12],
            "zero_libc": {"cold": cold_hdr, "session": sess_hdr},
            "proto_fail_closed": f"{proto_checks}/{proto_checks} PASS",
            "neg_header_checks": "4/4 PASS",
            "parity_vectors": f"{n}/{n} byte-exact (scalar==cold==rtt==batch)",
            "cold_fork_exec": {
                "total_ms": round(cold_total_ms, 2),
                "rps": round(n / (cold_total_ms / 1000.0), 1),
                "p50_ms": round(cold_p50, 4),
                "p95_ms": round(pct(cold_lat, 0.95), 4),
            },
            "persistent_session_rtt": {
                "total_ms": round(rtt_total_ms, 2),
                "rps": round(n / (rtt_total_ms / 1000.0), 1),
                "p50_ms": round(rtt_p50, 4),
                "p95_ms": round(pct(rtt_lat, 0.95), 4),
                "p50_speedup_x": round(cold_p50 / max(rtt_p50, 1e-9), 2),
                "total_speedup_x": round(cold_total_ms / max(rtt_total_ms, 1e-9), 2),
            },
            "persistent_session_batch": {
                "total_ms": round(batch_total_ms, 2),
                "rps": round(n / (batch_total_ms / 1000.0), 1),
                "total_speedup_x": round(cold_total_ms / max(batch_total_ms, 1e-9), 2),
            },
        }
        print(json.dumps(report, indent=2))
        print(
            f"LEDGER_FRAME_SESSION=PASS parity={n}/{n} neg=4/4 proto={proto_checks}/{proto_checks} "
            f"det={h1[:12]} rtt_p50_speedup={report['persistent_session_rtt']['p50_speedup_x']}x "
            f"batch_speedup={report['persistent_session_batch']['total_speedup_x']}x"
        )
    return 0


if __name__ == "__main__":
    sys.exit(main())
