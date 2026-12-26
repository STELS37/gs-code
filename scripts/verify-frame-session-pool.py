#!/usr/bin/env python3
"""Unified end-to-end verifier, fault-injection suite & benchmark for
scripts/frame_session_pool.py across all 6 production Frame-ABI v1 apps:
  - ledger
  - greenchat
  - slteshka
  - tender
  - office-managers-os
  - myvpn

Verifies per app:
  1. det 2/2 session ELF build + zero-libc (INTERP=0, DYNAMIC=0, NEEDED=0).
  2. Fail-closed SHA-256 verification before spawn (tampered hash rejected).
  3. Fail-closed framing rejection (trunc len, bad slot_count, bad flags)
     without poisoning live workers.
  4. Kill-switch fallback to cold fork+exec (GS_FRAME_SESSION_POOL_DISABLE=1)
     with exact byte-for-byte parity.
  5. Fault-injection: SIGKILL of a live worker PID mid-batch -> auto-restart
     (restarts >= 1) and 100% byte-exact batch completion.
  6. Concurrent requests (4 threads across pool_size=2) -> 100% byte-exact.
  7. End-to-end paired benchmark (cold vs pool sequential vs pool concurrent).

Plus a global timeout fault-injection test against a stalling worker shim:
  - FrameTimeoutError raised within deadline, wedged worker reaped & replaced.
"""

from __future__ import annotations

import hashlib
import importlib.util
import json
import os
import signal
import struct
import subprocess
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
SCRIPTS = REPO / "scripts"
sys.path.insert(0, str(SCRIPTS))

from frame_session_pool import (  # noqa: E402
    BinaryIntegrityError,
    FrameProtocolError,
    FrameSessionPool,
    FrameTimeoutError,
    sha256_file,
)


def _load_prod_verifier():
    spec = importlib.util.spec_from_file_location(
        "verify_all_prod_frame_sessions",
        SCRIPTS / "verify-all-prod-frame-sessions.py",
    )
    assert spec is not None and spec.loader is not None
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


_PROD = _load_prod_verifier()
DRIVER = _PROD.DRIVER
COMPILER_SH = _PROD.COMPILER_SH
SLOOP_GS = _PROD.SLOOP_GS
EX_DIR = _PROD.EX_DIR
MAGIC = _PROD.MAGIC
RESP_BYTES = _PROD.RESP_BYTES


def make_vectors_ledger() -> list[list[int]]:
    vecs: list[list[int]] = []
    for a in (0, 1, 2, 5, 10, 100):
        for b in (0, 1, 2, 5):
            for c in (0, 1, 10, 50, 250):
                vecs.append([a, b, c, 10, 5, 2, 1, 100, 50, 0, 1, 2, 3, 4, c % 6])
    return vecs  # 120


LEDGER_SPEC = {
    "name": "ledger",
    "app_src": REPO / "apps" / "pure-gs" / "ledger" / "main.gs",
    "wrap_src": EX_DIR / "ledger_frame_wrapper.gs",
    "sess_src": EX_DIR / "ledger_frame_session.gs",
    "slots": 34,
    "plen": 30,
    "mode": "u64",
    "vectors": make_vectors_ledger,
}

ALL_APPS = [LEDGER_SPEC, *_PROD.APPS]


def test_timeout_watchdog() -> dict[str, object]:
    """Verify timeout kills wedged worker, increments timeouts, and auto-recovers."""
    with tempfile.TemporaryDirectory(prefix="gs_pool_timeout_") as td_s:
        shim = Path(td_s) / "stall_worker.py"
        shim.write_text(
            "#!/usr/bin/env python3\n"
            "import struct, sys, time\n"
            "SLOTS = 2\n"
            "FLEN = 8 + SLOTS * 4\n"
            "while True:\n"
            "    b = sys.stdin.buffer.read(FLEN)\n"
            "    if not b or len(b) < FLEN:\n"
            "        break\n"
            "    _, _, v = struct.unpack_from('<IIq', b, 0)\n"
            "    if v == 999:\n"
            "        time.sleep(10.0)\n"
            "    sys.stdout.buffer.write(struct.pack('<q', v * 2))\n"
            "    sys.stdout.buffer.flush()\n",
            encoding="utf-8",
        )
        os.chmod(shim, 0o755)
        h = sha256_file(shim)
        with FrameSessionPool(shim, h, slots=2, pool_size=1, timeout_s=0.25, max_restarts=2) as pool:
            ok_req = struct.pack("<IIq", 2, 0, 21)
            stall_req = struct.pack("<IIq", 2, 0, 999)
            assert struct.unpack("<q", pool.call(ok_req))[0] == 42
            timed_out = False
            try:
                pool.call(stall_req)
            except FrameTimeoutError:
                timed_out = True
            assert timed_out, "expected FrameTimeoutError on stalled worker"
            # After timeout, replacement worker must immediately serve valid requests
            assert struct.unpack("<q", pool.call(ok_req))[0] == 42
            st = pool.stats()
            assert st["timeouts"] == 1, f"unexpected timeouts: {st}"
            assert st["restarts"] == 1, f"unexpected restarts: {st}"
            return {"status": "PASS", "timeouts": st["timeouts"], "restarts": st["restarts"]}


def verify_app_pool(spec: dict, sloop_src: str) -> dict[str, object]:
    name = spec["name"]
    slots = spec["slots"]
    plen = spec["plen"]
    pack_fn = _PROD.pack_u64_frame if spec["mode"] == "u64" else _PROD.pack_i32_frame

    app_raw = spec["app_src"].read_text(encoding="utf-8")
    std_src, app_body = _PROD.resolve_imports_raw(app_raw)
    app_cli_body = _PROD.strip_p5_metadata(app_raw)
    sess_src = spec["sess_src"].read_text(encoding="utf-8")

    with tempfile.TemporaryDirectory(prefix=f"gs_pool_{name}_") as td_s:
        td = Path(td_s)

        # Compile cold Frame-ABI v1 ELF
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
        cold_hdr = _PROD.check_zero_libc(cold_elf)
        cold_sha = sha256_file(cold_elf)

        # Compile session ELF twice (det 2/2)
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
        h1 = sha256_file(s1)
        h2 = sha256_file(s2)
        assert h1 == h2, f"{name} nondeterministic session ELF: {h1[:12]} != {h2[:12]}"
        sess_hdr = _PROD.check_zero_libc(s1)

        vecs = spec["vectors"]()
        frames = [pack_fn(slots, MAGIC, 1, 1, plen, v) for v in vecs]
        n = len(frames)

        # Baseline cold fork+exec
        cold_lat: list[float] = []
        cold_out: list[bytes] = []
        t0_c = time.perf_counter()
        for fr in frames:
            t0 = time.perf_counter()
            pc = subprocess.run([str(cold_elf)], input=fr, capture_output=True, env={}, check=True, timeout=5)
            cold_lat.append((time.perf_counter() - t0) * 1000.0)
            assert len(pc.stdout) == RESP_BYTES
            cold_out.append(pc.stdout)
        cold_total_ms = (time.perf_counter() - t0_c) * 1000.0

        # 1. Fail-closed SHA-256 tamper rejection
        tamper_ok = False
        try:
            FrameSessionPool(s1, "0" * 64, slots=slots, pool_size=1)
        except BinaryIntegrityError:
            tamper_ok = True
        assert tamper_ok, f"{name}: tampered SHA-256 was not rejected"

        # 2. Kill-switch fallback via env var (cold fork+exec)
        old_ks = os.environ.get("GS_FRAME_SESSION_POOL_DISABLE")
        os.environ["GS_FRAME_SESSION_POOL_DISABLE"] = "1"
        try:
            with FrameSessionPool(
                s1, h1, slots=slots, pool_size=2, cold_elf=cold_elf, cold_expected_sha256=cold_sha
            ) as ks_pool:
                for i in (0, n // 2, n - 1):
                    assert ks_pool.call(frames[i]) == cold_out[i], f"{name}: kill-switch parity mismatch at {i}"
                ks_stats = ks_pool.stats()
                assert ks_stats["mode"] == "cold_fallback"
                assert ks_stats["cold_requests"] == 3
                assert ks_stats["alive_workers"] == 0
        finally:
            if old_ks is None:
                os.environ.pop("GS_FRAME_SESSION_POOL_DISABLE", None)
            else:
                os.environ["GS_FRAME_SESSION_POOL_DISABLE"] = old_ks

        # 3. Persistent pool: parity + framing fail-closed + SIGKILL mid-batch + concurrency
        with FrameSessionPool(
            s1, h1, slots=slots, pool_size=2, timeout_s=2.0, max_restarts=3,
            cold_elf=cold_elf, cold_expected_sha256=cold_sha,
        ) as pool:
            # 3a. Sequential RTT parity & latency
            pool_lat: list[float] = []
            t0_p = time.perf_counter()
            for i, fr in enumerate(frames):
                t0 = time.perf_counter()
                got = pool.call(fr)
                pool_lat.append((time.perf_counter() - t0) * 1000.0)
                assert got == cold_out[i], f"{name}: pool RTT mismatch at {i}"
            pool_total_ms = (time.perf_counter() - t0_p) * 1000.0

            # 3b. Fail-closed framing checks (3 cases)
            bad_frames = [
                b"\x01\x02\x03\x04",  # truncated header/payload
                struct.pack("<II", slots - 1, 0) + b"\x00" * (slots * 4),  # wrong slot_count
                struct.pack("<II", slots, 1) + b"\x00" * (slots * 4),  # wrong flags
            ]
            for idx, bf in enumerate(bad_frames):
                rejected = False
                try:
                    pool.call(bf)
                except FrameProtocolError:
                    rejected = True
                assert rejected, f"{name}: bad frame[{idx}] not rejected"
            assert pool.call(frames[0]) == cold_out[0], f"{name}: post-bad-frame parity failed"

            # 3c. Fault-injection: SIGKILL live worker PID mid-batch
            restarts_before = pool.stats()["restarts"]
            mid = n // 2
            for i in range(n):
                if i == mid:
                    pids = pool.active_pids()
                    assert pids, f"{name}: no active worker PIDs to kill"
                    for pid in pids:
                        try:
                            os.kill(pid, signal.SIGKILL)
                        except ProcessLookupError:
                            pass
                    time.sleep(0.02)
                assert pool.call(frames[i]) == cold_out[i], f"{name}: post-SIGKILL mismatch at {i}"
            restarts_after = pool.stats()["restarts"]
            assert restarts_after >= restarts_before + 1, f"{name}: worker did not auto-restart"

            # 3d. Concurrent requests (4 threads across 2 pooled workers)
            t0_cc = time.perf_counter()
            with ThreadPoolExecutor(max_workers=4) as ex:
                conc_out = list(ex.map(pool.call, frames))
            conc_total_ms = (time.perf_counter() - t0_cc) * 1000.0
            for i in range(n):
                assert conc_out[i] == cold_out[i], f"{name}: concurrent mismatch at {i}"

            st = pool.stats()
            assert st["frame_errors"] == 3, f"{name}: unexpected frame_errors={st['frame_errors']}"
            assert st["integrity_errors"] == 0, f"{name}: unexpected integrity_errors"

        cold_p50 = _PROD.pct(cold_lat, 0.50)
        pool_p50 = _PROD.pct(pool_lat, 0.50)
        return {
            "app": name,
            "vectors": n,
            "parity": f"{n}/{n} byte-exact",
            "det_sha12": h1[:12],
            "zero_libc": {"cold": cold_hdr, "session": sess_hdr},
            "sha256_tamper": "PASS",
            "kill_switch": "PASS",
            "bad_frames": "3/3 PASS",
            "sigkill_restart": f"PASS (restarts={restarts_after})",
            "concurrent_4t": f"{n}/{n} PASS",
            "cold_total_ms": round(cold_total_ms, 2),
            "cold_p50_ms": round(cold_p50, 4),
            "pool_total_ms": round(pool_total_ms, 2),
            "pool_p50_ms": round(pool_p50, 4),
            "conc_total_ms": round(conc_total_ms, 2),
            "p50_speedup_x": round(cold_p50 / max(pool_p50, 1e-9), 2),
            "total_speedup_x": round(cold_total_ms / max(pool_total_ms, 1e-9), 2),
            "conc_speedup_x": round(cold_total_ms / max(conc_total_ms, 1e-9), 2),
        }


def main() -> int:
    sloop_src = SLOOP_GS.read_text(encoding="utf-8")
    sloop_sha12 = hashlib.sha256(SLOOP_GS.read_bytes()).hexdigest()[:12]
    timeout_res = test_timeout_watchdog()
    results = [verify_app_pool(spec, sloop_src) for spec in ALL_APPS]
    total_vecs = sum(r["vectors"] for r in results)
    report = {
        "task": "GS-FRAME-SESSION-POOL-RUNTIME-AND-WATCHDOG",
        "std_session_loop_sha12": sloop_sha12,
        "timeout_watchdog": timeout_res,
        "apps_passed": len(results),
        "apps_total": len(ALL_APPS),
        "total_parity_vectors": total_vecs,
        "all_pass": True,
        "results": results,
    }
    print(json.dumps(report, indent=2))
    print(
        f"FRAME_SESSION_POOL=PASS apps={len(results)}/{len(ALL_APPS)} "
        f"parity={total_vecs}/{total_vecs} fault_injection=PASS sloop={sloop_sha12}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
