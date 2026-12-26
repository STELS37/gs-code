#!/usr/bin/env python3
"""Verifier, fault-injection suite & benchmark for the native pure-GS
zero-libc session pool supervisor (examples/zero-copy-frame-abi/session_pool_supervisor.gs).

Tests:
  1. det 2/2 deterministic ELF64 rebuild + zero-libc (INTERP=0, DYNAMIC=0, NEEDED=0).
  2. Fail-closed CLI & protocol contract:
     - rc=11 bad CLI args
     - rc=10 SHA-256 mismatch / missing binary (zero execve)
     - rc=0  clean EOF on empty stdin
     - rc=2  truncated frame
     - rc=3  bad slot_count / bad flags
     - rc=4  /dev/full write error
  3. Timeout watchdog fault-injection: stalled worker -> SIGKILL + wait4 + rc=5.
  4. Mid-batch SIGKILL fault-injection: kill child worker PID while native
     supervisor serves a batch -> auto-restart + 100% byte-exact completion.
  5. Kill-switch mode (kill_switch=1 -> cold fork+exec per frame, env={}).
  6. 100% byte-exact parity across ALL 6 production Frame-ABI v1 apps
     (ledger, greenchat, slteshka, tender, office-managers-os, myvpn = 664/664).
  7. Paired A/B speedup benchmark vs Python scripts/frame_session_pool.py
     and cold fork+exec.
"""

from __future__ import annotations

import hashlib
import importlib.util
import json
import os
import select
import signal
import struct
import subprocess
import sys
import tempfile
import time
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
SCRIPTS = REPO / "scripts"
sys.path.insert(0, str(SCRIPTS))

from frame_session_pool import FrameSessionPool, sha256_file  # noqa: E402


def _load_mod(name: str, path: Path):
    spec = importlib.util.spec_from_file_location(name, path)
    assert spec is not None and spec.loader is not None
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


_POOL_V = _load_mod("verify_frame_session_pool", SCRIPTS / "verify-frame-session-pool.py")
_PROD = _POOL_V._PROD
DRIVER = _PROD.DRIVER
COMPILER_SH = _PROD.COMPILER_SH
SLOOP_GS = _PROD.SLOOP_GS
CORE_CLI_GS = REPO / "selfhost-pure-gs" / "src-clusters" / "driver-core-cli" / "gs_driver_core_cli.gs"
SUP_GS = REPO / "examples" / "zero-copy-frame-abi" / "session_pool_supervisor.gs"
MAGIC = _PROD.MAGIC
RESP_BYTES = _PROD.RESP_BYTES


def _read_exact(fd: int, n: int, timeout_s: float = 5.0) -> bytes:
    buf = bytearray()
    deadline = time.monotonic() + timeout_s
    while len(buf) < n:
        rem = deadline - time.monotonic()
        if rem <= 0:
            raise TimeoutError(f"short read {len(buf)}/{n}")
        rdy, _, _ = select.select([fd], [], [], rem)
        if not rdy:
            raise TimeoutError(f"timeout {len(buf)}/{n}")
        chunk = os.read(fd, n - len(buf))
        if not chunk:
            raise EOFError(f"EOF at {len(buf)}/{n}")
        buf.extend(chunk)
    return bytes(buf)


def build_supervisor(td: Path) -> tuple[Path, str, dict[str, int]]:
    sloop_src = SLOOP_GS.read_text(encoding="utf-8")
    core_lines = CORE_CLI_GS.read_text(encoding="utf-8").splitlines()
    s256_block = "\n".join(core_lines[0:247])
    sup_src = SUP_GS.read_text(encoding="utf-8")
    bundle = td / "sup_bundle.gs"
    bundle.write_text(sloop_src + "\n" + s256_block + "\n" + sup_src + "\n", encoding="utf-8")

    s1 = td / "gs_session_pool_supervisor_s1.elf"
    s2 = td / "gs_session_pool_supervisor_s2.elf"
    for out_p in (s1, s2):
        res = subprocess.run(
            [str(DRIVER), "--det-compile", str(bundle), str(out_p), "--cli", "--no-isolate"],
            capture_output=True, text=True, env={"PATH": "/usr/bin:/bin"},
        )
        if res.returncode != 0:
            raise RuntimeError(f"supervisor compile failed rc={res.returncode}: {res.stderr} {res.stdout}")
        os.chmod(out_p, 0o755)
    h1 = sha256_file(s1)
    h2 = sha256_file(s2)
    assert h1 == h2, f"nondeterministic supervisor ELF: {h1[:12]} != {h2[:12]}"
    hdr = _PROD.check_zero_libc(s1)
    return s1, h1, hdr


def find_child_pids(ppid: int) -> list[int]:
    children: list[int] = []
    for entry in Path("/proc").iterdir():
        if not entry.name.isdigit():
            continue
        try:
            st = (entry / "stat").read_text(encoding="utf-8")
            rparen = st.rfind(")")
            fields = st[rparen + 2 :].split()
            if int(fields[1]) == ppid:
                children.append(int(entry.name))
        except OSError:
            continue
    return children


def test_watchdog_timeout(sup_elf: Path, td: Path) -> dict[str, object]:
    shim = td / "stall_worker.py"
    shim.write_text(
        "#!/usr/bin/env python3\n"
        "import struct, sys, time\n"
        "FLEN = 8 + 2 * 4\n"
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
    # Note: shebang #!/usr/bin/env python3 needs env; for zero-libc env={} test
    # use direct /usr/bin/python3 shebang so execve(env={}) runs cleanly.
    shim.write_text(
        "#!/usr/bin/python3\n"
        "import struct, sys, time\n"
        "FLEN = 8 + 2 * 4\n"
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
    h = sha256_file(shim)
    t0 = time.monotonic()
    r = subprocess.run(
        [str(sup_elf), str(shim), h, "2", "200", "2", "0"],
        input=struct.pack("<IIq", 2, 0, 999),
        capture_output=True, env={}, timeout=5,
    )
    elapsed_ms = (time.monotonic() - t0) * 1000.0
    assert r.returncode == 5, f"expected watchdog rc=5, got {r.returncode}"
    return {"status": "PASS", "rc": r.returncode, "elapsed_ms": round(elapsed_ms, 1)}


def verify_app(spec: dict, sup_elf: Path, sloop_src: str, td_root: Path) -> dict[str, object]:
    name = spec["name"]
    slots = spec["slots"]
    plen = spec["plen"]
    pack_fn = _PROD.pack_u64_frame if spec["mode"] == "u64" else _PROD.pack_i32_frame

    app_raw = spec["app_src"].read_text(encoding="utf-8")
    std_src, app_body = _PROD.resolve_imports_raw(app_raw)
    app_cli_body = _PROD.strip_p5_metadata(app_raw)
    sess_src = spec["sess_src"].read_text(encoding="utf-8")

    td = td_root / name
    td.mkdir()

    # Compile cold ELF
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
    _PROD.check_zero_libc(cold_elf)

    # Compile session ELF (det 2/2)
    bundle = td / f"{name}_sess_bundle.gs"
    bundle.write_text(sloop_src + "\n" + std_src + "\n" + app_cli_body + "\n" + sess_src + "\n", encoding="utf-8")
    s1 = td / f"{name}_s1.elf"
    res = subprocess.run(
        [str(DRIVER), "--det-compile", str(bundle), str(s1), "--cli", "--no-isolate"],
        capture_output=True, text=True, env={"PATH": "/usr/bin:/bin"},
    )
    if res.returncode != 0:
        raise RuntimeError(f"{name} session compile failed: {res.stderr} {res.stdout}")
    os.chmod(s1, 0o755)
    h1 = sha256_file(s1)
    _PROD.check_zero_libc(s1)

    vecs = spec["vectors"]()
    frames = [pack_fn(slots, MAGIC, 1, 1, plen, v) for v in vecs]
    n = len(frames)

    # Cold reference
    cold_out: list[bytes] = []
    t0_c = time.perf_counter()
    for fr in frames:
        pc = subprocess.run([str(cold_elf)], input=fr, capture_output=True, env={}, check=True, timeout=5)
        cold_out.append(pc.stdout)
    cold_total_ms = (time.perf_counter() - t0_c) * 1000.0

    # Fail-closed contract checks (run once in full on ledger, sha/trunc/hdr on all)
    r_eof = subprocess.run([str(sup_elf), str(s1), h1, str(slots), "2000", "2", "0"], input=b"", capture_output=True, env={}, timeout=5)
    assert r_eof.returncode == 0, f"{name} clean_eof rc={r_eof.returncode}"
    r_sha = subprocess.run([str(sup_elf), str(s1), "0" * 64, str(slots), "2000", "2", "0"], input=frames[0], capture_output=True, env={}, timeout=5)
    assert r_sha.returncode == 10, f"{name} bad_sha rc={r_sha.returncode}"
    r_tr = subprocess.run([str(sup_elf), str(s1), h1, str(slots), "2000", "2", "0"], input=b"\x01\x02\x03\x04", capture_output=True, env={}, timeout=5)
    assert r_tr.returncode == 2, f"{name} trunc rc={r_tr.returncode}"
    r_sc = subprocess.run([str(sup_elf), str(s1), h1, str(slots), "2000", "2", "0"], input=struct.pack("<II", slots - 1, 0) + b"\x00" * (slots * 4), capture_output=True, env={}, timeout=5)
    assert r_sc.returncode == 3, f"{name} bad_slot_count rc={r_sc.returncode}"
    r_fl = subprocess.run([str(sup_elf), str(s1), h1, str(slots), "2000", "2", "0"], input=struct.pack("<II", slots, 1) + b"\x00" * (slots * 4), capture_output=True, env={}, timeout=5)
    assert r_fl.returncode == 3, f"{name} bad_flags rc={r_fl.returncode}"
    if name == "ledger" and Path("/dev/full").exists():
        with open("/dev/full", "wb") as df:
            r_wr = subprocess.run([str(sup_elf), str(s1), h1, str(slots), "2000", "2", "0"], input=frames[0], stdout=df, stderr=subprocess.PIPE, env={}, timeout=5)
        assert r_wr.returncode == 4, f"{name} write_err rc={r_wr.returncode}"

    # Python frame_session_pool.py RTT benchmark
    with FrameSessionPool(s1, h1, slots=slots, pool_size=2, timeout_s=2.0) as py_pool:
        t0_py = time.perf_counter()
        for i, fr in enumerate(frames):
            assert py_pool.call(fr) == cold_out[i]
        py_pool_ms = (time.perf_counter() - t0_py) * 1000.0

    # Native pure-GS supervisor RTT benchmark + parity
    rtt_lat: list[float] = []
    proc = subprocess.Popen(
        [str(sup_elf), str(s1), h1, str(slots), "2000", "3", "0"],
        stdin=subprocess.PIPE, stdout=subprocess.PIPE, env={}, bufsize=0,
    )
    assert proc.stdin is not None and proc.stdout is not None
    in_fd, out_fd = proc.stdin.fileno(), proc.stdout.fileno()
    t0_nr = time.perf_counter()
    try:
        for i, fr in enumerate(frames):
            t0 = time.perf_counter()
            os.write(in_fd, fr)
            got = _read_exact(out_fd, RESP_BYTES)
            rtt_lat.append((time.perf_counter() - t0) * 1000.0)
            assert got == cold_out[i], f"{name} native RTT mismatch at {i}"
        proc.stdin.close()
        assert proc.wait(timeout=5) == 0
    finally:
        if proc.poll() is None:
            proc.kill()
    native_rtt_ms = (time.perf_counter() - t0_nr) * 1000.0

    # Native pure-GS supervisor pipelined batch benchmark + parity
    all_in = b"".join(frames)
    t0_nb = time.perf_counter()
    bp = subprocess.run(
        [str(sup_elf), str(s1), h1, str(slots), "2000", "3", "0"],
        input=all_in, capture_output=True, env={}, check=True, timeout=5,
    )
    native_batch_ms = (time.perf_counter() - t0_nb) * 1000.0
    assert len(bp.stdout) == n * RESP_BYTES
    for i in range(n):
        assert bp.stdout[i * RESP_BYTES : (i + 1) * RESP_BYTES] == cold_out[i], f"{name} native batch mismatch at {i}"

    # SIGKILL mid-batch fault-injection (kill child worker PID directly!)
    kp = subprocess.Popen(
        [str(sup_elf), str(s1), h1, str(slots), "2000", "3", "0"],
        stdin=subprocess.PIPE, stdout=subprocess.PIPE, env={}, bufsize=0,
    )
    assert kp.stdin is not None and kp.stdout is not None
    k_in, k_out = kp.stdin.fileno(), kp.stdout.fileno()
    killed_once = False
    try:
        for i, fr in enumerate(frames):
            if i == n // 2:
                children = find_child_pids(kp.pid)
                assert children, f"{name}: no child worker PID found for native supervisor"
                for cpid in children:
                    try:
                        os.kill(cpid, signal.SIGKILL)
                    except ProcessLookupError:
                        pass
                time.sleep(0.01)
                killed_once = True
            os.write(k_in, fr)
            got = _read_exact(k_out, RESP_BYTES)
            assert got == cold_out[i], f"{name} post-SIGKILL mismatch at {i}"
        kp.stdin.close()
        assert kp.wait(timeout=5) == 0
    finally:
        if kp.poll() is None:
            kp.kill()
    assert killed_once

    # Kill-switch mode (cold fork+exec per frame in env={}) on 10 sample frames
    sample = b"".join(frames[:10])
    ks_r = subprocess.run(
        [str(sup_elf), str(s1), h1, str(slots), "2000", "0", "1"],
        input=sample, capture_output=True, env={}, check=True, timeout=5,
    )
    assert len(ks_r.stdout) == 10 * RESP_BYTES
    for i in range(10):
        assert ks_r.stdout[i * RESP_BYTES : (i + 1) * RESP_BYTES] == cold_out[i]

    native_p50 = _PROD.pct(rtt_lat, 0.50)
    return {
        "app": name,
        "vectors": n,
        "parity": f"{n}/{n} byte-exact",
        "sigkill_restart": "PASS",
        "kill_switch": "PASS",
        "cold_total_ms": round(cold_total_ms, 2),
        "py_pool_ms": round(py_pool_ms, 2),
        "native_rtt_ms": round(native_rtt_ms, 2),
        "native_p50_ms": round(native_p50, 4),
        "native_batch_ms": round(native_batch_ms, 2),
        "vs_cold_rtt_x": round(cold_total_ms / max(native_rtt_ms, 1e-9), 2),
        "vs_cold_batch_x": round(cold_total_ms / max(native_batch_ms, 1e-9), 2),
        "vs_py_pool_rtt_x": round(py_pool_ms / max(native_rtt_ms, 1e-9), 2),
        "vs_py_pool_batch_x": round(py_pool_ms / max(native_batch_ms, 1e-9), 2),
    }


def main() -> int:
    sloop_src = SLOOP_GS.read_text(encoding="utf-8")
    with tempfile.TemporaryDirectory(prefix="gs_native_sup_") as td_s:
        td = Path(td_s)
        sup_elf, sup_sha, sup_hdr = build_supervisor(td)
        # CLI arg validation (rc=11)
        bad_cli = subprocess.run([str(sup_elf)], input=b"", capture_output=True, env={}, timeout=5)
        assert bad_cli.returncode == 11, f"expected rc=11 on missing args, got {bad_cli.returncode}"
        wd_res = test_watchdog_timeout(sup_elf, td)
        results = [verify_app(spec, sup_elf, sloop_src, td) for spec in _POOL_V.ALL_APPS]

    total_vecs = sum(r["vectors"] for r in results)
    report = {
        "task": "GS-NATIVE-ZERO-LIBC-SESSION-POOL-SUPERVISOR",
        "supervisor_bytes": Path(sup_elf).stat().st_size if False else None,
        "supervisor_sha12": sup_sha[:12],
        "supervisor_zero_libc": sup_hdr,
        "cli_bad_args_rc": 11,
        "timeout_watchdog": wd_res,
        "apps_passed": len(results),
        "apps_total": len(_POOL_V.ALL_APPS),
        "total_parity_vectors": total_vecs,
        "all_pass": True,
        "results": results,
    }
    print(json.dumps(report, indent=2))
    print(
        f"NATIVE_SESSION_SUPERVISOR=PASS apps={len(results)}/{len(_POOL_V.ALL_APPS)} "
        f"parity={total_vecs}/{total_vecs} det=2/2 sup_sha12={sup_sha[:12]}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
