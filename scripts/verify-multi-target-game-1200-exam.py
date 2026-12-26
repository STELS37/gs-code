#!/usr/bin/env python3
"""Cross-platform 1,200-tick deterministic game loop universality exam.

Compiles a single platform-independent .gs module
(examples/cross-platform-exam/game_tick_crc_core.gs) through
scripts/gs-multi-target-router.py onto ALL 3 real independent targets:
  1. x86_64-linux-elf64  (native exec on de3, det=2/2)
  2. wasm32-mvp          (Node.js WebAssembly, det=2/2)
  3. aarch64-linux-elf64 (qemu-aarch64, det=2/2)

Verifies:
  - 1,200 deterministic ticks (20s @ 60 FPS, dt_ms=16/17 cadence).
  - Bit-exact intermediate checkpoints (200, 400, 600, 800, 1000, 1200) and
    final state hash: x86_64 == wasm32 == ref (and aarch64 QEMU exit_u8 on final).
  - Real wall-clock total_ms and p50_ms per tick on native x86_64 & wasm32.
  - Fail-closed rejection (rc=3 before codegen) for audio/graphics/network.

Strictly NOT named scripts/test-*.py. Zero new .c, zero .bak*.
"""
from __future__ import annotations

import json
import math
import struct
import subprocess
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ROUTER = ROOT / "scripts" / "gs-multi-target-router.py"
SRC = ROOT / "examples" / "cross-platform-exam" / "game_tick_crc_core.gs"
ENTRY = "game_tick_step"
TICKS = 1200
CHECKPOINTS = (200, 400, 600, 800, 1000, 1200)
SEED_HASH = 2166136261  # FNV-1a-32 offset basis


def u32(x: int) -> int:
    return x & 0xFFFFFFFF


def fnv1a_byte(h: int, b: int) -> int:
    return u32((u32(h) ^ (b & 0xFF)) * 16777619)


def fnv1a_u32(h: int, v: int) -> int:
    h = fnv1a_byte(h, v & 0xFF)
    h = fnv1a_byte(h, (v >> 8) & 0xFF)
    h = fnv1a_byte(h, (v >> 16) & 0xFF)
    return fnv1a_byte(h, (v >> 24) & 0xFF)


def step_coord(pos: int, delta: int) -> int:
    return (pos + 1000 + (delta % 1000)) % 1000


def ref_tick(state_hash: int, input_dir: int, dt_ms: int) -> int:
    nx = step_coord(state_hash % 1000, ((input_dir & 3) - 1) * (dt_ms & 63))
    ny = step_coord((state_hash >> 10) % 1000, (((input_dir >> 2) & 3) - 1) * (dt_ms & 63))
    s = fnv1a_u32(state_hash, nx)
    s = fnv1a_u32(s, ny)
    s = fnv1a_u32(s, (state_hash >> 20) & 4095)
    return fnv1a_u32(s, dt_ms & 255)


def input_at(tick: int) -> tuple[int, int]:
    input_dir = (tick * 5 + 3) & 15
    dt_ms = 17 if (tick % 3 == 0) else 16
    return input_dir, dt_ms


def run_router(args: list[str], *, check: bool = True) -> subprocess.CompletedProcess:
    return subprocess.run(
        ["python3", str(ROUTER), *args],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        check=check,
    )


def pct(vals: list[float], p: float) -> float:
    s = sorted(vals)
    idx = min(len(s) - 1, max(0, int(math.ceil(p * len(s))) - 1))
    return round(s[idx], 4)


def run_x86_1200(elf: Path) -> tuple[dict[int, int], int, float, float]:
    h = SEED_HASH
    ckpts: dict[int, int] = {}
    times: list[float] = []
    t_start = time.perf_counter()
    for tick in range(1, TICKS + 1):
        inp_dir, dt_ms = input_at(tick)
        payload = struct.pack("<QQQ", h, inp_dir, dt_ms)
        t0 = time.perf_counter()
        pr = subprocess.run([str(elf)], env={"PATH": ""}, input=payload, capture_output=True, check=True)
        times.append((time.perf_counter() - t0) * 1000.0)
        h = struct.unpack("<q", pr.stdout[:8])[0]
        if tick in CHECKPOINTS:
            ckpts[tick] = h
    total_ms = round((time.perf_counter() - t_start) * 1000.0, 2)
    return ckpts, h, total_ms, pct(times, 0.50)


NODE_1200_JS = r"""
const fs = require('fs');
const wasmPath = process.argv[1];
const seedHash = BigInt(process.argv[2]);
const ticks = Number(process.argv[3]);
const buf = fs.readFileSync(wasmPath);
const instance = new WebAssembly.Instance(new WebAssembly.Module(buf), {});
const fn = instance.exports.game_tick_step;
let h = seedHash;
const ckpts = {};
const times = [];
const tStart = process.hrtime.bigint();
for (let t = 1; t <= ticks; t++) {
  const inpDir = BigInt((t * 5 + 3) & 15);
  const dtMs = BigInt((t % 3 === 0) ? 17 : 16);
  const t0 = process.hrtime.bigint();
  h = fn(h, inpDir, dtMs);
  const t1 = process.hrtime.bigint();
  times.push(Number(t1 - t0) / 1e6);
  if (t % 200 === 0) ckpts[t] = h.toString();
}
const totalMs = Number(process.hrtime.bigint() - tStart) / 1e6;
times.sort((a, b) => a - b);
const p50Ms = times[Math.ceil(0.5 * times.length) - 1];
console.log(JSON.stringify({ ckpts, final: h.toString(), total_ms: Number(totalMs.toFixed(2)), p50_ms: Number(p50Ms.toFixed(6)) }));
"""


def run_wasm_1200(wasm: Path) -> tuple[dict[int, int], int, float, float]:
    pr = subprocess.run(
        ["node", "-e", NODE_1200_JS, str(wasm), str(SEED_HASH), str(TICKS)],
        capture_output=True,
        text=True,
        check=True,
    )
    res = json.loads(pr.stdout.strip())
    return {int(k): int(v) for k, v in res["ckpts"].items()}, int(res["final"]), res["total_ms"], res["p50_ms"]


def main() -> None:
    # 1. Reference 1,200-tick run.
    ref_h = SEED_HASH
    ref_ckpts: dict[int, int] = {}
    prev_h = SEED_HASH
    last_inp = (0, 16)
    for tick in range(1, TICKS + 1):
        prev_h = ref_h
        last_inp = input_at(tick)
        ref_h = ref_tick(ref_h, last_inp[0], last_inp[1])
        if tick in CHECKPOINTS:
            ref_ckpts[tick] = ref_h

    with tempfile.TemporaryDirectory(prefix="gs-mt-game1200-") as td:
        tmp = Path(td)

        # 2. Fail-closed capability matrix rejection (audio/graphics/network -> rc=3).
        neg_passed = 0
        for target, cap in (("wasm32", "audio"), ("aarch64-linux", "graphics"), ("wasm32", "network")):
            pr = run_router(
                ["--input", str(SRC), "--target", target, "--require-cap", cap, "--out", str(tmp / "neg.bin"), "--json"],
                check=False,
            )
            assert pr.returncode == 3, f"expected rc=3 for {target}/{cap}, got {pr.returncode}"
            neg_passed += 1

        # 3. Compile x86_64-linux-elf64 (det=2/2) & wasm32-mvp (det=2/2).
        x1, x2 = tmp / "game_1.x86.elf", tmp / "game_2.x86.elf"
        rx1 = json.loads(run_router(["--input", str(SRC), "--target", "x86_64-linux", "--scalars", "3", "--out", str(x1), "--json"]).stdout)
        rx2 = json.loads(run_router(["--input", str(SRC), "--target", "x86_64-linux", "--scalars", "3", "--out", str(x2), "--json"]).stdout)
        assert rx1["sha256"] == rx2["sha256"], "x86_64 non-deterministic"

        w1, w2 = tmp / "game_1.wasm", tmp / "game_2.wasm"
        rw1 = json.loads(run_router(["--input", str(SRC), "--target", "wasm32", "--entry", ENTRY, "--out", str(w1), "--json"]).stdout)
        rw2 = json.loads(run_router(["--input", str(SRC), "--target", "wasm32", "--entry", ENTRY, "--out", str(w2), "--json"]).stdout)
        assert rw1["sha256"] == rw2["sha256"], "wasm32 non-deterministic"

        # 4. Run 1,200 ticks on x86_64 (native) & wasm32 (Node.js) and assert exact parity.
        x_ckpts, x_final, x_total_ms, x_p50_ms = run_x86_1200(x1)
        w_ckpts, w_final, w_total_ms, w_p50_ms = run_wasm_1200(w1)
        assert x_ckpts == ref_ckpts == w_ckpts, f"checkpoint mismatch: ref={ref_ckpts} x86={x_ckpts} wasm={w_ckpts}"
        assert x_final == ref_h == w_final, f"final hash mismatch: ref={ref_h} x86={x_final} wasm={w_final}"

        # 5. Compile & execute final tick (1,200) on aarch64-linux-elf64 via qemu-aarch64 (det=2/2).
        a1, a2 = tmp / "game_1.a64.elf", tmp / "game_2.a64.elf"
        args_csv = f"{prev_h},{last_inp[0]},{last_inp[1]}"
        ra1 = json.loads(run_router(["--input", str(SRC), "--target", "aarch64-linux", "--entry", ENTRY, "--args", args_csv, "--out", str(a1), "--json"]).stdout)
        ra2 = json.loads(run_router(["--input", str(SRC), "--target", "aarch64-linux", "--entry", ENTRY, "--args", args_csv, "--out", str(a2), "--json"]).stdout)
        assert ra1["sha256"] == ra2["sha256"], "aarch64 non-deterministic"
        pa = subprocess.run(["qemu-aarch64", str(a1)], capture_output=True, check=False)
        assert pa.returncode == (ref_h & 0xFF), f"aarch64 QEMU final tick u8 mismatch: got={pa.returncode} exp={ref_h & 0xFF}"

    summary = {
        "source": str(SRC.relative_to(ROOT)),
        "ticks": TICKS,
        "checkpoints_exact": f"{len(CHECKPOINTS)}/{len(CHECKPOINTS)}",
        "final_hash": ref_h,
        "fail_closed_caps": f"{neg_passed}/{neg_passed}",
        "x86_64": {"bytes": rx1["bytes"], "sha256_12": rx1["sha256"][:12], "det": "2/2", "total_ms": x_total_ms, "p50_ms": x_p50_ms},
        "wasm32": {"bytes": rw1["bytes"], "sha256_12": rw1["sha256"][:12], "det": "2/2", "total_ms": w_total_ms, "p50_ms": w_p50_ms},
        "aarch64": {"bytes": ra1["bytes"], "sha256_12": ra1["sha256"][:12], "det": "2/2", "qemu_exit_u8": pa.returncode, "expected_u8": ref_h & 0xFF},
    }
    print("MULTI_TARGET_GAME_1200_EXAM_PASS " + json.dumps(summary, sort_keys=True))


if __name__ == "__main__":
    main()
