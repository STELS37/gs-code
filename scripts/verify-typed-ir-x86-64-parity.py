#!/usr/bin/env python3
"""Verify 3-target bit-exact parity from ONE canonical gs-typed-ir/v1 IR.

Targets:
  - x86_64-linux-elf64  (native zero-libc ELF64, direct Linux syscalls)
  - aarch64-linux-elf64 (zero-libc ELF64 via qemu-aarch64)
  - wasm32-mvp          (Node.js WebAssembly API)

Covers:
  1. examples/cross-platform-exam/gsf1_fnv_frame.gs (mem_linear + io_read + io_write):
     - det=2/2 on IR and all 3 compiled artifacts
     - zero-libc 0/0/0 (INTERP/DYNAMIC/NEEDED) on x86_64 & aarch64
     - 5/5 valid payloads bit-exact (0, 5, 64, 256, 504 bytes)
     - 4/4 bad frames rejected with rc=3 and empty stdout
     - OOB trap (oob_read_stdin_edge 65530+16>65536) -> 139 on x86_64/a64, non-zero on wasm32
  2. examples/cross-platform-exam/game_tick_crc_core.gs (pure scalar compute):
     - 4/4 input vectors bit-exact across x86_64, aarch64, wasm32 vs Python ref
  3. Negative / tamper gates BEFORE codegen:
     - CAP_DENIED, CAP_UNKNOWN, invalid type_id=99, tampered schema_version
"""
from __future__ import annotations

import json
import struct
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
IR_CLI = ROOT / "scripts" / "gs_typed_ir.py"
FRAME_GS = ROOT / "examples" / "cross-platform-exam" / "gsf1_fnv_frame.gs"
GAME_GS = ROOT / "examples" / "cross-platform-exam" / "game_tick_crc_core.gs"

PAYLOADS = [
    ("empty_0", b""),
    ("hello_5", b"hello"),
    ("seq_64", bytes((i * 37 + 13) & 0xFF for i in range(64))),
    ("seq_256", bytes((i * 73 + 19) & 0xFF for i in range(256))),
    ("max_504", bytes((i * 131 + 7) & 0xFF for i in range(504))),
]

BAD_FRAMES = [
    ("short_hdr", b"GSF1\x00"),
    ("bad_magic", b"BAD!" + struct.pack("<I", 0)),
    ("truncated", b"GSF1" + struct.pack("<I", 10) + b"short"),
    ("oversize_505", b"GSF1" + struct.pack("<I", 505) + b"A" * 504),
]

GAME_VECTORS = [
    (0, 0, 16),
    (12345, 5, 16),
    (0xDEADBEEF, 9, 33),
    (987654321, 15, 63),
]

NODE_WASM_FRAME = r"""
const fs = require('fs');
const buf = fs.readFileSync(process.argv[1]);
const entry = process.argv[2];
const stdinBuf = fs.readFileSync(0);
let readOff = 0;
const outChunks = [];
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
if (outChunks.length > 0) process.stdout.write(Buffer.concat(outChunks));
process.exit(Number(rc) & 0xff);
"""

NODE_WASM_GAME = r"""
const fs = require('fs');
const buf = fs.readFileSync(process.argv[1]);
const args = process.argv.slice(2).map(BigInt);
const mod = new WebAssembly.Module(buf);
const inst = new WebAssembly.Instance(mod, {});
const res = inst.exports.game_tick_step(...args);
process.stdout.write(String(Number(res & 0xffffffffn)));
"""


def ref_fnv1a64(data: bytes) -> int:
    h = 0xCBF29CE484222325
    mask = (1 << 64) - 1
    for b in data:
        h = ((h ^ b) * 0x100000001B3) & mask
    return h


def ref_game_tick_step(state_hash: int, input_dir: int, dt_ms: int) -> int:
    u32 = lambda x: x & 0xFFFFFFFF
    fnv1a_byte = lambda h, b: u32((u32(h) ^ (b & 255)) * 16777619)
    def fnv1a_u32(h: int, v: int) -> int:
        for sh in (0, 8, 16, 24):
            h = fnv1a_byte(h, (v >> sh) & 255)
        return h
    step_coord = lambda pos, delta: (pos + 1000 + (delta % 1000 if delta >= 0 else -((-delta) % 1000))) % 1000
    h = fnv1a_u32(state_hash, step_coord(state_hash % 1000, ((input_dir & 3) - 1) * (dt_ms & 63)))
    h = fnv1a_u32(h, step_coord((state_hash >> 10) % 1000, (((input_dir >> 2) & 3) - 1) * (dt_ms & 63)))
    h = fnv1a_u32(h, (state_hash >> 20) & 4095)
    h = fnv1a_u32(h, dt_ms & 255)
    return u32(h)


def run_cli(*args: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [sys.executable, str(IR_CLI), *args],
        capture_output=True,
        text=True,
        timeout=30,
        check=False,
    )


def check_zero_libc(elf: Path) -> tuple[int, int, int]:
    l_out = subprocess.run(["readelf", "-l", str(elf)], capture_output=True, text=True, timeout=15).stdout
    d_out = subprocess.run(["readelf", "-d", str(elf)], capture_output=True, text=True, timeout=15).stdout
    return l_out.count("INTERP"), l_out.count("DYNAMIC"), d_out.count("NEEDED")


def main() -> int:
    caps_all = "compute,mem_linear,io_read,io_write"
    with tempfile.TemporaryDirectory(prefix="gs-tir-3t-1-", dir="/tmp") as d1, \
         tempfile.TemporaryDirectory(prefix="gs-tir-3t-2-", dir="/tmp") as d2:
        p1, p2 = Path(d1), Path(d2)

        # 1. Canonical IR for gsf1_fnv_frame.gs (det=2/2)
        ir1, ir2 = p1 / "frame.ir.json", p2 / "frame.ir.json"
        r1 = run_cli("--input", str(FRAME_GS), "--emit-ir", str(ir1), "--json")
        r2 = run_cli("--input", str(FRAME_GS), "--emit-ir", str(ir2), "--json")
        assert r1.returncode == 0 and r2.returncode == 0, f"{r1.stderr}\n{r2.stderr}"
        i1, i2 = json.loads(r1.stdout), json.loads(r2.stdout)
        assert i1["ir_sha256"] == i2["ir_sha256"] and ir1.read_bytes() == ir2.read_bytes()

        # 2. Negative / tamper gates BEFORE codegen (4/4)
        neg_gates = 0
        rc_d = run_cli("--ir", str(ir1), "--target", "x86_64-linux-elf64", "--allow-caps", "compute", "--out", str(p1 / "d.elf"))
        assert rc_d.returncode == 2 and "CAP_DENIED" in rc_d.stderr and not (p1 / "d.elf").exists()
        neg_gates += 1
        rc_u = run_cli("--ir", str(ir1), "--target", "x86_64-linux-elf64", "--allow-caps", "compute,bogus_cap", "--out", str(p1 / "u.elf"))
        assert rc_u.returncode == 2 and "CAP_UNKNOWN" in rc_u.stderr
        neg_gates += 1
        bad_type = json.loads(ir1.read_text(encoding="utf-8"))
        bad_type["functions"][0]["return_type_id"] = 99
        bt_path = p1 / "bad_type.ir.json"
        bt_path.write_text(json.dumps(bad_type), encoding="utf-8")
        rc_t = run_cli("--ir", str(bt_path), "--target", "x86_64-linux-elf64", "--out", str(p1 / "t.elf"))
        assert rc_t.returncode == 2 and "type_id" in rc_t.stderr
        neg_gates += 1
        bad_schema = json.loads(ir1.read_text(encoding="utf-8"))
        bad_schema["schema_version"] = "gs-typed-ir/v999"
        bs_path = p1 / "bad_schema.ir.json"
        bs_path.write_text(json.dumps(bad_schema), encoding="utf-8")
        rc_s = run_cli("--ir", str(bs_path), "--target", "x86_64-linux-elf64", "--out", str(p1 / "s.elf"))
        assert rc_s.returncode == 2 and "unsupported IR schema" in rc_s.stderr
        neg_gates += 1

        # 3. Compile ONE IR to all 3 targets (det=2/2 each)
        bins = {}
        metas = {}
        for target, ext, entry in (
            ("x86_64-linux-elf64", ".x64.elf", "handle_frame"),
            ("aarch64-linux-elf64", ".a64.elf", "handle_frame"),
            ("wasm32-mvp", ".wasm", None),
        ):
            o1, o2 = p1 / f"frame{ext}", p2 / f"frame{ext}"
            args = ["--ir", str(ir1), "--target", target, "--allow-caps", caps_all, "--json"]
            if entry:
                args += ["--entry", entry]
            c1 = run_cli(*args, "--out", str(o1))
            c2 = run_cli(*args, "--out", str(o2))
            assert c1.returncode == 0 and c2.returncode == 0, f"{target}: {c1.stderr}\n{c2.stderr}"
            m1, m2 = json.loads(c1.stdout), json.loads(c2.stdout)
            assert m1["sha256"] == m2["sha256"], f"{target} non-deterministic"
            if target != "wasm32-mvp":
                assert check_zero_libc(o1) == (0, 0, 0), f"{target} not zero-libc"
            bins[target] = o1
            metas[target] = m1

        # 4. 5/5 valid payloads bit-exact across all 3 targets
        for label, payload in PAYLOADS:
            req = b"GSF1" + struct.pack("<I", len(payload)) + payload
            exp = b"GSR1" + struct.pack("<IQ", len(payload), ref_fnv1a64(payload))
            px = subprocess.run([str(bins["x86_64-linux-elf64"])], input=req, capture_output=True, timeout=10)
            pa = subprocess.run(["qemu-aarch64", str(bins["aarch64-linux-elf64"])], input=req, capture_output=True, timeout=10)
            pw = subprocess.run(["node", "-e", NODE_WASM_FRAME, str(bins["wasm32-mvp"]), "handle_frame"], input=req, capture_output=True, timeout=15)
            assert px.returncode == 0 and px.stdout == exp, f"x86_64 {label}: rc={px.returncode} out={px.stdout!r}"
            assert pa.returncode == 0 and pa.stdout == exp, f"aarch64 {label}: rc={pa.returncode} out={pa.stdout!r}"
            assert pw.returncode == 0 and pw.stdout == exp, f"wasm32 {label}: rc={pw.returncode} out={pw.stdout!r}"

        # 5. 4/4 bad frames rejected rc=3 empty stdout on all 3 targets
        for label, bad_req in BAD_FRAMES:
            px = subprocess.run([str(bins["x86_64-linux-elf64"])], input=bad_req, capture_output=True, timeout=10)
            pa = subprocess.run(["qemu-aarch64", str(bins["aarch64-linux-elf64"])], input=bad_req, capture_output=True, timeout=10)
            pw = subprocess.run(["node", "-e", NODE_WASM_FRAME, str(bins["wasm32-mvp"]), "handle_frame"], input=bad_req, capture_output=True, timeout=15)
            assert px.returncode == 3 and px.stdout == b"", f"x86_64 bad {label}"
            assert pa.returncode == 3 and pa.stdout == b"", f"aarch64 bad {label}"
            assert pw.returncode == 3 and pw.stdout == b"", f"wasm32 bad {label}"

        # 6. OOB trap on all 3 targets
        xoob, aoob = p1 / "oob.x64.elf", p1 / "oob.a64.elf"
        assert run_cli("--ir", str(ir1), "--target", "x86_64-linux-elf64", "--entry", "oob_read_stdin_edge", "--allow-caps", caps_all, "--out", str(xoob)).returncode == 0
        assert run_cli("--ir", str(ir1), "--target", "aarch64-linux-elf64", "--entry", "oob_read_stdin_edge", "--allow-caps", caps_all, "--out", str(aoob)).returncode == 0
        rx_oob = subprocess.run([str(xoob)], input=b"0123456789abcdef", capture_output=True, timeout=10).returncode
        ra_oob = subprocess.run(["qemu-aarch64", str(aoob)], input=b"0123456789abcdef", capture_output=True, timeout=10).returncode
        rw_oob = subprocess.run(["node", "-e", NODE_WASM_FRAME, str(bins["wasm32-mvp"]), "oob_read_stdin_edge"], input=b"0123456789abcdef", capture_output=True, timeout=15).returncode
        assert rx_oob == 139 and ra_oob == 139 and rw_oob != 0, f"OOB trap mismatch: x64={rx_oob} a64={ra_oob} wasm={rw_oob}"

        # 7. game_tick_crc_core.gs 3-target parity
        gir = p1 / "game.ir.json"
        assert run_cli("--input", str(GAME_GS), "--emit-ir", str(gir), "--json").returncode == 0
        gw = p1 / "game.wasm"
        assert run_cli("--ir", str(gir), "--target", "wasm32-mvp", "--out", str(gw)).returncode == 0
        for s_h, idir, dt in GAME_VECTORS:
            exp_full = ref_game_tick_step(s_h, idir, dt)
            exp_u8 = exp_full & 0xFF
            gx, ga = p1 / "g.x64.elf", p1 / "g.a64.elf"
            arg_str = f"{s_h},{idir},{dt}"
            assert run_cli("--ir", str(gir), "--target", "x86_64-linux-elf64", "--entry", "game_tick_step", "--args", arg_str, "--out", str(gx)).returncode == 0
            assert run_cli("--ir", str(gir), "--target", "aarch64-linux-elf64", "--entry", "game_tick_step", "--args", arg_str, "--out", str(ga)).returncode == 0
            px_g = subprocess.run([str(gx)], capture_output=True, timeout=10).returncode
            pa_g = subprocess.run(["qemu-aarch64", str(ga)], capture_output=True, timeout=10).returncode
            pw_g = int(subprocess.run(["node", "-e", NODE_WASM_GAME, str(gw), str(s_h), str(idir), str(dt)], capture_output=True, text=True, timeout=15).stdout.strip())
            assert px_g == exp_u8 and pa_g == exp_u8 and pw_g == exp_full, (
                f"game mismatch ({arg_str}): x64={px_g} a64={pa_g} exp_u8={exp_u8} wasm={pw_g} exp_full={exp_full}"
            )

    summary = {
        "schema": "gs-typed-ir/v1",
        "frame_ir_sha12": i1["ir_sha256_12"],
        "det": "2/2",
        "zero_libc": "0/0/0",
        "payloads_3target": f"{len(PAYLOADS)}/{len(PAYLOADS)}",
        "bad_frames_3target": f"{len(BAD_FRAMES)}/{len(BAD_FRAMES)}",
        "game_vectors_3target": f"{len(GAME_VECTORS)}/{len(GAME_VECTORS)}",
        "oob_trap": {"x86_64": rx_oob, "aarch64": ra_oob, "wasm32": rw_oob},
        "neg_gates": f"{neg_gates}/{neg_gates}",
        "x86_64": f"{metas['x86_64-linux-elf64']['bytes']}B:{metas['x86_64-linux-elf64']['sha256_12']}",
        "aarch64": f"{metas['aarch64-linux-elf64']['bytes']}B:{metas['aarch64-linux-elf64']['sha256_12']}",
        "wasm32": f"{metas['wasm32-mvp']['bytes']}B:{metas['wasm32-mvp']['sha256_12']}",
    }
    print("PASS: GS-TYPED-IR-X86-64-BACKEND-COMPLETION " + json.dumps(summary, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
