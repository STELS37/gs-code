#!/usr/bin/env python3
"""Cross-platform save/resume migration (tick 600 checkpoint: x86_64 -> wasm32 & aarch64)
+ apples-to-apples persistent benchmark (x86_64_cold vs x86_64_persistent vs wasm32 vs aarch64_qemu).

Reuses examples/cross-platform-exam/game_tick_crc_core.gs through
scripts/gs-multi-target-router.py. Zero live ELF modifications, zero new .c, zero .bak*.
"""
from __future__ import annotations

import json
import struct
import subprocess
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ROUTER = ROOT / "scripts" / "gs-multi-target-router.py"
CORE_SRC = ROOT / "examples" / "cross-platform-exam" / "game_tick_crc_core.gs"
TICKS = 1200
SPLIT_TICK = 600
SEED_HASH = 2166136261
EXPECTED_FINAL = 1093765269
CKPT_MAGIC = b"GSC1"
CKPT_VER = 1


def fnv1a64(data: bytes) -> int:
    h = 0xCBF29CE484222325
    mask = (1 << 64) - 1
    for b in data:
        h = ((h ^ b) * 0x100000001B3) & mask
    return h


def pack_checkpoint(tick: int, state_hash: int) -> bytes:
    hdr = CKPT_MAGIC + struct.pack("<III", CKPT_VER, tick, state_hash & 0xFFFFFFFF)
    return hdr + struct.pack("<Q", fnv1a64(hdr))


def verify_and_unpack_checkpoint(blob: bytes) -> tuple[int, int]:
    if len(blob) != 24:
        raise ValueError(f"bad checkpoint length: {len(blob)}")
    hdr, tag = blob[:16], struct.unpack("<Q", blob[16:24])[0]
    if hdr[:4] != CKPT_MAGIC:
        raise ValueError("bad checkpoint magic")
    ver, tick, state_hash = struct.unpack("<III", hdr[4:16])
    if ver != CKPT_VER:
        raise ValueError(f"bad checkpoint version: {ver}")
    if fnv1a64(hdr) != tag:
        raise ValueError("checkpoint CRC mismatch")
    return tick, state_hash


def run_router(args: list[str], *, check: bool = True) -> subprocess.CompletedProcess:
    return subprocess.run(
        ["python3", str(ROUTER), *args],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        check=check,
    )


def input_at(tick: int) -> tuple[int, int]:
    return ((tick * 5 + 3) & 15), (17 if (tick % 3 == 0) else 16)


def make_x86_persistent_src(core_text: str) -> str:
    # Non-recursive hierarchical unroll (3 * 4 * 4 * 5 * 5 = 1200 ticks)
    # so pure-GS x86_64 runs all 1,200 ticks in ONE single process with zero fork+exec.
    return core_text + """
fn s1(h: int, t: int) -> int =
  game_tick_step(h, (t * 5 + 3) & 15, (t % 3 == 0) ? 17 : 16);

fn s5(h: int, t: int) -> int =
  s1(s1(s1(s1(s1(h, t), t + 1), t + 2), t + 3), t + 4);

fn s25(h: int, t: int) -> int =
  s5(s5(s5(s5(s5(h, t), t + 5), t + 10), t + 15), t + 20);

fn s100(h: int, t: int) -> int =
  s25(s25(s25(s25(h, t), t + 25), t + 50), t + 75);

fn s400(h: int, t: int) -> int =
  s100(s100(s100(s100(h, t), t + 100), t + 200), t + 300);

fn run_1200_persistent(seed_hash: int) -> int =
  s400(s400(s400(seed_hash, 1), 401), 801);
"""


def make_a64_replay_src(core_text: str) -> str:
    # Reads 16-byte input (u64 start_hash, u64 start_tick) from stdin via linear memory,
    # runs ticks start_tick..1200 in-process inside qemu-aarch64, writes 8-byte u64 final hash.
    return core_text + """
fn run_ticks_a64() -> int {
  let n: int = io_read_stdin(0, 16);
  if n != 16 {
    return 3;
  }
  let mut h: int = mem_read_u64(0);
  let mut t: int = mem_read_u64(8);
  while t <= 1200 {
    let inp: int = (t * 5 + 3) & 15;
    let dt: int = if (t % 3) == 0 { 17 } else { 16 };
    h = game_tick_step(h, inp, dt);
    t = t + 1;
  }
  mem_write_u64(64, h);
  let w: int = io_write_stdout(64, 8);
  if w != 8 {
    return 4;
  }
  return 0;
}
"""


NODE_RESUME_JS = r"""
const fs = require('fs');
const wasmPath = process.argv[1];
const startHash = BigInt(process.argv[2]);
const startTick = Number(process.argv[3]);
const endTick = Number(process.argv[4]);
const buf = fs.readFileSync(wasmPath);
const inst = new WebAssembly.Instance(new WebAssembly.Module(buf), {});
const fn = inst.exports.game_tick_step;
let h = startHash;
const t0 = process.hrtime.bigint();
for (let t = startTick; t <= endTick; t++) {
  const inp = BigInt((t * 5 + 3) & 15);
  const dt = BigInt((t % 3 === 0) ? 17 : 16);
  h = fn(h, inp, dt);
}
const elapsedMs = Number(process.hrtime.bigint() - t0) / 1e6;
console.log(JSON.stringify({ final: h.toString(), elapsed_ms: Number(elapsedMs.toFixed(3)) }));
"""


def main() -> None:
    core_text = CORE_SRC.read_text(encoding="utf-8")

    with tempfile.TemporaryDirectory(prefix="gs-mt-replay-") as td:
        tmp = Path(td)

        # 1. Compile single-tick x86_64 (cold baseline) + persistent x86_64 + wasm32 + aarch64 replay.
        x_cold = tmp / "cold.x86.elf"
        run_router(["--input", str(CORE_SRC), "--target", "x86_64-linux", "--scalars", "3", "--out", str(x_cold), "--json"])

        xp_src = tmp / "game_x86_persistent.gs"
        xp_src.write_text(make_x86_persistent_src(core_text), encoding="utf-8")
        x_pers = tmp / "pers.x86.elf"
        run_router(["--input", str(xp_src), "--target", "x86_64-linux", "--scalars", "1", "--out", str(x_pers), "--json"])

        w_elf = tmp / "game.wasm"
        run_router(["--input", str(CORE_SRC), "--target", "wasm32", "--entry", "game_tick_step", "--out", str(w_elf), "--json"])

        a64_src = tmp / "game_a64_replay.gs"
        a64_src.write_text(make_a64_replay_src(core_text), encoding="utf-8")
        a64_elf = tmp / "replay.a64.elf"
        run_router(["--input", str(a64_src), "--target", "aarch64-linux", "--entry", "run_ticks_a64", "--out", str(a64_elf), "--json"])

        # 2. Run native x86_64 cold for ticks 1..600 (save GSC1 checkpoint) and 601..1200 (measure cold 1200).
        h = SEED_HASH
        t_cold0 = time.perf_counter()
        ckpt_bytes = b""
        for t in range(1, TICKS + 1):
            inp, dt = input_at(t)
            pr = subprocess.run([str(x_cold)], env={"PATH": ""}, input=struct.pack("<QQQ", h, inp, dt), capture_output=True, check=True)
            h = struct.unpack("<q", pr.stdout[:8])[0]
            if t == SPLIT_TICK:
                ckpt_bytes = pack_checkpoint(t, h)
        x_cold_ms = round((time.perf_counter() - t_cold0) * 1000.0, 2)
        assert h == EXPECTED_FINAL, f"x86 cold final mismatch: {h}"

        # 3. Fail-closed checkpoint corruption tests.
        bad_ckpts = {
            "bad_magic": b"XXXX" + ckpt_bytes[4:],
            "bad_version": ckpt_bytes[:4] + struct.pack("<I", 99) + ckpt_bytes[8:],
            "crc_tamper": ckpt_bytes[:12] + struct.pack("<I", 0xDEADBEEF) + ckpt_bytes[16:],
            "truncated": ckpt_bytes[:10],
        }
        ckpt_neg_ok = 0
        for name, blob in bad_ckpts.items():
            try:
                verify_and_unpack_checkpoint(blob)
            except ValueError:
                ckpt_neg_ok += 1
            else:
                raise AssertionError(f"corrupted checkpoint {name} was accepted!")

        # 4. Deserialize tick 600 checkpoint and resume ticks 601..1200 on wasm32 & aarch64.
        resumed_tick, resumed_hash = verify_and_unpack_checkpoint(ckpt_bytes)
        assert resumed_tick == SPLIT_TICK

        pw_res = subprocess.run(
            ["node", "-e", NODE_RESUME_JS, str(w_elf), str(resumed_hash), str(SPLIT_TICK + 1), str(TICKS)],
            capture_output=True, text=True, check=True,
        )
        w_res = json.loads(pw_res.stdout.strip())
        assert int(w_res["final"]) == EXPECTED_FINAL, f"wasm32 resume mismatch: {w_res}"

        pa_res = subprocess.run(
            ["qemu-aarch64", str(a64_elf)],
            input=struct.pack("<QQ", resumed_hash, SPLIT_TICK + 1),
            capture_output=True, check=True,
        )
        a_res_final = struct.unpack("<Q", pa_res.stdout[:8])[0]
        assert a_res_final == EXPECTED_FINAL, f"aarch64 resume mismatch: {a_res_final}"

        # 5. Full 1,200-tick persistent benchmark comparison (1 process per target, 0 fork+exec per tick).
        t_xp0 = time.perf_counter()
        pxp = subprocess.run([str(x_pers)], env={"PATH": ""}, input=struct.pack("<Q", SEED_HASH), capture_output=True, check=True)
        x_pers_ms = round((time.perf_counter() - t_xp0) * 1000.0, 3)
        xp_final = struct.unpack("<q", pxp.stdout[:8])[0]
        assert xp_final == EXPECTED_FINAL, f"x86 persistent final mismatch: {xp_final}"

        pw_full = subprocess.run(
            ["node", "-e", NODE_RESUME_JS, str(w_elf), str(SEED_HASH), "1", str(TICKS)],
            capture_output=True, text=True, check=True,
        )
        w_full = json.loads(pw_full.stdout.strip())
        assert int(w_full["final"]) == EXPECTED_FINAL

        t_a0 = time.perf_counter()
        pa_full = subprocess.run(
            ["qemu-aarch64", str(a64_elf)],
            input=struct.pack("<QQ", SEED_HASH, 1),
            capture_output=True, check=True,
        )
        a_full_ms = round((time.perf_counter() - t_a0) * 1000.0, 3)
        a_full_final = struct.unpack("<Q", pa_full.stdout[:8])[0]
        assert a_full_final == EXPECTED_FINAL

    summary = {
        "ticks": TICKS,
        "split_tick": SPLIT_TICK,
        "checkpoint_hash": resumed_hash,
        "final_hash": EXPECTED_FINAL,
        "cross_migration_exact": {
            "x86_to_wasm32": int(w_res["final"]) == EXPECTED_FINAL,
            "x86_to_aarch64_qemu": a_res_final == EXPECTED_FINAL,
        },
        "bad_checkpoints_rejected": f"{ckpt_neg_ok}/{len(bad_ckpts)}",
        "bench_1200_ticks_ms": {
            "x86_64_cold_fork_exec": x_cold_ms,
            "x86_64_persistent_1proc": x_pers_ms,
            "wasm32_node_inproc": w_full["elapsed_ms"],
            "aarch64_qemu_1proc": a_full_ms,
        },
        "speedup_x86_persistent_vs_cold": round(x_cold_ms / max(x_pers_ms, 0.001), 1),
    }
    print("MULTI_TARGET_GAME_REPLAY_BENCH_PASS " + json.dumps(summary, sort_keys=True))


if __name__ == "__main__":
    main()
