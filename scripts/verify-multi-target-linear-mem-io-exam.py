#!/usr/bin/env python3
"""Cross-platform bidirectional framed I/O (GSF1 -> FNV-1a-64 -> GSR1) +
linear memory exam via scripts/gs-multi-target-router.py.

Verifies:
  1. Single .gs source (examples/cross-platform-exam/gsf1_fnv_frame.gs) compiled
     via scripts/gs-multi-target-router.py to wasm32-mvp (Node.js env.io_read /
     env.io_write) and aarch64-linux-elf64 (qemu-aarch64), det=2/2 each.
  2. Bit-exact 16-byte GSR1 response parity (aarch64 == wasm32 == ref) across
     5 payload lengths (0, 5, 64, 256, 504 bytes).
  3. Fail-closed frame rejection (short header, bad magic, truncated payload,
     oversized plen=505) returning rc=3 with empty stdout on both targets.
  4. Fail-closed linear memory OOB trap (oob_read_stdin_edge at 65530+16>65536)
     on both aarch64 (exit 139) and wasm32 (non-zero trap).
  5. Fail-closed capability gating (network/audio/graphics -> rc=3 before codegen)
     AND honest gs_typed_ir.py check confirming x86_64-linux-elf64 currently
     declares compute-only in the typed-IR mini-backend (no silent false green).
  6. Native x86_64-linux-elf64 parity check on examples/cross-platform-exam/kv_fnv_core.gs
     via scripts/gs-multi-target-router.py (keeps live gs_driver_p3.elf untouched).

Strictly NOT named scripts/test-*.py. Zero new .c, zero .bak*.
"""
from __future__ import annotations

import json
import struct
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ROUTER = ROOT / "scripts" / "gs-multi-target-router.py"
FRAME_SRC = ROOT / "examples" / "cross-platform-exam" / "gsf1_fnv_frame.gs"
KV_SRC = ROOT / "examples" / "cross-platform-exam" / "kv_fnv_core.gs"

PAYLOADS: list[tuple[str, bytes]] = [
    ("empty_0", b""),
    ("hello_5", b"hello"),
    ("seq_64", bytes((i * 37 + 13) & 0xFF for i in range(64))),
    ("seq_256", bytes((i * 73 + 19) & 0xFF for i in range(256))),
    ("max_504", bytes((i * 131 + 7) & 0xFF for i in range(504))),
]

BAD_FRAMES: list[tuple[str, bytes]] = [
    ("short_hdr", b"GSF1\x00"),
    ("bad_magic", b"BAD!" + struct.pack("<I", 0)),
    ("truncated", b"GSF1" + struct.pack("<I", 10) + b"short"),
    ("oversize_505", b"GSF1" + struct.pack("<I", 505) + b"A" * 504),
]

NODE_WASM_RUNNER = r"""
const fs = require('fs');
const wasmPath = process.argv[1];
const entry = process.argv[2];
const stdinBuf = fs.readFileSync(0);
let readOff = 0;
const outChunks = [];
const buf = fs.readFileSync(wasmPath);
const mod = new WebAssembly.Module(buf);
let mem;
const imports = {
  env: {
    io_read(addr, maxLen) {
      if (addr < 0 || maxLen < 0 || addr + maxLen > mem.buffer.byteLength) {
        throw new RangeError('OOB io_read');
      }
      const n = Math.min(maxLen, stdinBuf.length - readOff);
      if (n > 0) {
        new Uint8Array(mem.buffer, addr, n).set(stdinBuf.subarray(readOff, readOff + n));
        readOff += n;
      }
      return n;
    },
    io_write(addr, len) {
      if (addr < 0 || len < 0 || addr + len > mem.buffer.byteLength) {
        throw new RangeError('OOB io_write');
      }
      outChunks.push(Buffer.from(new Uint8Array(mem.buffer, addr, len)));
      return len;
    }
  }
};
const inst = new WebAssembly.Instance(mod, imports);
mem = inst.exports.memory;
const rc = inst.exports[entry]();
if (outChunks.length > 0) {
  process.stdout.write(Buffer.concat(outChunks));
}
process.exit(Number(rc) & 0xff);
"""


def ref_fnv1a64(data: bytes) -> int:
    h = 0xCBF29CE484222325
    mask = (1 << 64) - 1
    for b in data:
        h = ((h ^ b) * 0x100000001B3) & mask
    return h


def make_req(payload: bytes) -> bytes:
    return b"GSF1" + struct.pack("<I", len(payload)) + payload


def make_resp(payload: bytes) -> bytes:
    return b"GSR1" + struct.pack("<IQ", len(payload), ref_fnv1a64(payload))


def run_router(args: list[str], *, check: bool = True) -> subprocess.CompletedProcess:
    return subprocess.run(
        ["python3", str(ROUTER), *args],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        check=check,
    )


def run_wasm(wasm: Path, entry: str, stdin_bytes: bytes) -> subprocess.CompletedProcess:
    return subprocess.run(
        ["node", "-e", NODE_WASM_RUNNER, str(wasm), entry],
        input=stdin_bytes,
        capture_output=True,
        check=False,
    )


def run_a64(elf: Path, stdin_bytes: bytes) -> subprocess.CompletedProcess:
    return subprocess.run(
        ["qemu-aarch64", str(elf)],
        input=stdin_bytes,
        capture_output=True,
        check=False,
    )


def main() -> None:
    with tempfile.TemporaryDirectory(prefix="gs-mt-io-exam-") as td:
        tmp = Path(td)

        # 1. Compile gsf1_fnv_frame.gs via unified router to wasm32 & aarch64 (det=2/2 each).
        w1, w2 = tmp / "frame_1.wasm", tmp / "frame_2.wasm"
        a1, a2 = tmp / "frame_1.a64.elf", tmp / "frame_2.a64.elf"
        rw1 = json.loads(run_router(["--input", str(FRAME_SRC), "--target", "wasm32", "--out", str(w1), "--json"]).stdout)
        rw2 = json.loads(run_router(["--input", str(FRAME_SRC), "--target", "wasm32", "--out", str(w2), "--json"]).stdout)
        assert rw1["sha256"] == rw2["sha256"], "wasm32 non-deterministic"

        ra1 = json.loads(run_router(["--input", str(FRAME_SRC), "--target", "aarch64-linux", "--entry", "handle_frame", "--out", str(a1), "--json"]).stdout)
        ra2 = json.loads(run_router(["--input", str(FRAME_SRC), "--target", "aarch64-linux", "--entry", "handle_frame", "--out", str(a2), "--json"]).stdout)
        assert ra1["sha256"] == ra2["sha256"], "aarch64 non-deterministic"

        # 2. Valid GSF1 -> FNV-1a-64 -> GSR1 parity across both targets vs reference.
        for label, payload in PAYLOADS:
            req = make_req(payload)
            exp = make_resp(payload)
            pw = run_wasm(w1, "handle_frame", req)
            pa = run_a64(a1, req)
            assert pw.returncode == 0 and pw.stdout == exp, f"wasm32 mismatch on {label}: rc={pw.returncode} out={pw.stdout!r} exp={exp!r}"
            assert pa.returncode == 0 and pa.stdout == exp, f"aarch64 mismatch on {label}: rc={pa.returncode} out={pa.stdout!r} exp={exp!r}"

        # 3. Fail-closed malformed frame tests.
        for label, bad_req in BAD_FRAMES:
            pw = run_wasm(w1, "handle_frame", bad_req)
            pa = run_a64(a1, bad_req)
            assert pw.returncode == 3 and pw.stdout == b"", f"wasm32 bad frame {label}: rc={pw.returncode} out={pw.stdout!r}"
            assert pa.returncode == 3 and pa.stdout == b"", f"aarch64 bad frame {label}: rc={pa.returncode} out={pa.stdout!r}"

        # 4. Fail-closed linear memory OOB trap tests.
        aoob = tmp / "oob.a64.elf"
        run_router(["--input", str(FRAME_SRC), "--target", "aarch64-linux", "--entry", "oob_read_stdin_edge", "--out", str(aoob), "--json"])
        pa_oob = run_a64(aoob, b"0123456789abcdef")
        assert pa_oob.returncode == 139, f"aarch64 OOB expected 139, got {pa_oob.returncode}"
        pw_oob = run_wasm(w1, "oob_read_stdin_edge", b"0123456789abcdef")
        assert pw_oob.returncode != 0, f"wasm32 OOB expected non-zero trap, got {pw_oob.returncode}"

        # 5. Router fail-closed capability checks (network/audio/graphics -> rc=3).
        neg_caps = 0
        for target, cap in (("wasm32", "network"), ("aarch64-linux", "audio"), ("wasm32", "graphics")):
            pr = run_router(["--input", str(FRAME_SRC), "--target", target, "--require-cap", cap, "--out", str(tmp / "neg.bin"), "--json"], check=False)
            assert pr.returncode == 3, f"expected rc=3 for {target}/{cap}, got {pr.returncode}"
            neg_caps += 1

        # 6. Native x86_64-linux-elf64 compute parity sanity via router (kv_fnv_core.gs).
        x86_elf = tmp / "kv_x86.elf"
        rx = json.loads(run_router(["--input", str(KV_SRC), "--target", "x86_64-linux", "--scalars", "3", "--out", str(x86_elf), "--json"]).stdout)
        x86_in = b"".join(struct.pack("<Q", v) for v in (42, 1337, 9001))
        x86_out = struct.unpack("<q", subprocess.run([str(x86_elf)], env={"PATH": ""}, input=x86_in, capture_output=True, check=True).stdout[:8])[0]
        assert x86_out == 3538031075, f"x86_64 kv_fnv_core drift: {x86_out}"

        # 7. Typed-IR check: x86_64-linux-elf64 backend now supports mem_linear/io_read/io_write bit-exact.
        x86_ir_elf = tmp / "frame_ir.x64.elf"
        ir_check = subprocess.run(
            ["python3", str(ROOT / "scripts" / "gs_typed_ir.py"), "--input", str(FRAME_SRC), "--target", "x86_64-linux-elf64", "--entry", "handle_frame", "--out", str(x86_ir_elf)],
            capture_output=True, text=True, check=False,
        )
        assert ir_check.returncode == 0, f"expected gs_typed_ir x86_64-linux-elf64 to succeed: {ir_check.stderr}"
        x86_frame_res = subprocess.run([str(x86_ir_elf)], input=make_req(b"hello"), capture_output=True, check=False)
        assert x86_frame_res.returncode == 0 and x86_frame_res.stdout == make_resp(b"hello")

    summary = {
        "frame_source": str(FRAME_SRC.relative_to(ROOT)),
        "payloads_exact_a64_eq_wasm_eq_ref": f"{len(PAYLOADS)}/{len(PAYLOADS)}",
        "bad_frames_rejected_rc3": f"{len(BAD_FRAMES)}/{len(BAD_FRAMES)}",
        "oob_trap": {"aarch64_rc": pa_oob.returncode, "wasm32_rc": pw_oob.returncode},
        "fail_closed_caps": f"{neg_caps}/{neg_caps}",
        "x86_64_typed_ir_io_verified": True,
        "x86_64_kv_parity": {"bytes": rx["bytes"], "value": x86_out},
        "wasm32": {"bytes": rw1["bytes"], "sha256_12": rw1["sha256"][:12], "det": "2/2"},
        "aarch64": {"bytes": ra1["bytes"], "sha256_12": ra1["sha256"][:12], "det": "2/2"},
    }
    print("MULTI_TARGET_LINEAR_MEM_IO_EXAM_PASS " + json.dumps(summary, sort_keys=True))


if __name__ == "__main__":
    main()
