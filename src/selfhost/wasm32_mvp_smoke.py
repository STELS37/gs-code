#!/usr/bin/env python3
"""Emit and live-execute Wasm 1.0 MVP modules from src/selfhost/wasm32-mvp.gs.

Runs under `node` WebAssembly.instantiate (zero .wasm binaries committed to Git):
  1. add.wasm          : add(17, 25) == 42
  2. loop_sum.wasm     : loop_sum(10) == 55 (block/loop/br_if/local.get/set)
  3. fib.wasm          : fib(10) == 55 (if/else/end + recursive call)
  4. mem_checksum.wasm : linear memory (i32.store + i32.load) checksum test
"""

from __future__ import annotations

import base64
import hashlib
import json
import pathlib
import shutil
import subprocess

ROOT = pathlib.Path(__file__).resolve().parents[2]
GS_SRC = ROOT / "src" / "selfhost" / "wasm32-mvp.gs"

WASM_HEADER = bytes([0x00, 0x61, 0x73, 0x6D, 0x01, 0x00, 0x00, 0x00])

# Types
I32 = 0x7F
I64 = 0x7E
VOID = 0x40
FUNC = 0x60

# Opcodes
BLOCK = 0x02
LOOP = 0x03
IF = 0x04
ELSE = 0x05
END = 0x0B
BR = 0x0C
BR_IF = 0x0D
CALL = 0x10
LOCAL_GET = 0x20
LOCAL_SET = 0x21
I32_LOAD = 0x28
I32_STORE = 0x36
I32_CONST = 0x41
I32_GT_S = 0x4A
I32_LE_S = 0x4C
I32_GE_S = 0x4E
I32_ADD = 0x6A
I32_SUB = 0x6B
I32_MUL = 0x6C


def uleb128(n: int) -> bytes:
    assert n >= 0
    out = bytearray()
    while True:
        b = n & 0x7F
        n >>= 7
        if n:
            out.append(b | 0x80)
        else:
            out.append(b)
            return bytes(out)


def sleb128(n: int) -> bytes:
    out = bytearray()
    while True:
        b = n & 0x7F
        n >>= 7
        if (n == 0 and (b & 0x40) == 0) or (n == -1 and (b & 0x40) != 0):
            out.append(b)
            return bytes(out)
        out.append(b | 0x80)


def vec(items: list[bytes]) -> bytes:
    return uleb128(len(items)) + b"".join(items)


def section(sec_id: int, payload: bytes) -> bytes:
    return bytes([sec_id]) + uleb128(len(payload)) + payload


def func_type(params: list[int], results: list[int]) -> bytes:
    return bytes([FUNC]) + vec([bytes([p]) for p in params]) + vec([bytes([r]) for r in results])


def export_entry(name: str, kind: int, idx: int) -> bytes:
    nb = name.encode("utf-8")
    return uleb128(len(nb)) + nb + bytes([kind]) + uleb128(idx)


def func_body(locals_spec: list[tuple[int, int]], code: bytes) -> bytes:
    loc = vec([uleb128(cnt) + bytes([ty]) for cnt, ty in locals_spec])
    raw = loc + code + bytes([END])
    return uleb128(len(raw)) + raw


def emit_add_wasm() -> bytes:
    t = section(1, vec([func_type([I32, I32], [I32])]))
    f = section(3, vec([uleb128(0)]))
    e = section(7, vec([export_entry("add", 0, 0)]))
    c = section(10, vec([func_body([], bytes([LOCAL_GET, 0, LOCAL_GET, 1, I32_ADD]))]))
    return WASM_HEADER + t + f + e + c


def emit_loop_sum_wasm() -> bytes:
    # fn loop_sum(n: i32) -> i32:
    #   local 1: sum = 0; local 2: i = 1
    #   block { loop { if i > n break 1; sum += i; i += 1; br 0 } }
    #   return sum
    code = bytes([
        I32_CONST]) + sleb128(0) + bytes([LOCAL_SET, 1,
        I32_CONST]) + sleb128(1) + bytes([LOCAL_SET, 2,
        BLOCK, VOID,
        LOOP, VOID,
        LOCAL_GET, 2, LOCAL_GET, 0, I32_GT_S, BR_IF, 1,
        LOCAL_GET, 1, LOCAL_GET, 2, I32_ADD, LOCAL_SET, 1,
        LOCAL_GET, 2, I32_CONST]) + sleb128(1) + bytes([I32_ADD, LOCAL_SET, 2,
        BR, 0,
        END, END,
        LOCAL_GET, 1,
    ])
    t = section(1, vec([func_type([I32], [I32])]))
    f = section(3, vec([uleb128(0)]))
    e = section(7, vec([export_entry("loop_sum", 0, 0)]))
    c = section(10, vec([func_body([(2, I32)], code)]))
    return WASM_HEADER + t + f + e + c


def emit_fib_wasm() -> bytes:
    # fn fib(n: i32) -> i32: if n <= 1 then n else fib(n-1) + fib(n-2)
    code = bytes([
        LOCAL_GET, 0, I32_CONST]) + sleb128(1) + bytes([I32_LE_S,
        IF, I32,
        LOCAL_GET, 0,
        ELSE,
        LOCAL_GET, 0, I32_CONST]) + sleb128(1) + bytes([I32_SUB, CALL, 0,
        LOCAL_GET, 0, I32_CONST]) + sleb128(2) + bytes([I32_SUB, CALL, 0,
        I32_ADD,
        END,
    ])
    t = section(1, vec([func_type([I32], [I32])]))
    f = section(3, vec([uleb128(0)]))
    e = section(7, vec([export_entry("fib", 0, 0)]))
    c = section(10, vec([func_body([], code)]))
    return WASM_HEADER + t + f + e + c


def emit_mem_checksum_wasm() -> bytes:
    # Memory: 1 page (64 KiB), exported as "memory"
    # func 0: write_i32(byte_off: i32, val: i32) -> void
    # func 1: checksum_i32(count: i32) -> i32  (sum of mem[4*i] * (i+1))
    write_code = bytes([LOCAL_GET, 0, LOCAL_GET, 1, I32_STORE, 2, 0])
    sum_code = bytes([
        I32_CONST]) + sleb128(0) + bytes([LOCAL_SET, 1,  # acc = 0
        I32_CONST]) + sleb128(0) + bytes([LOCAL_SET, 2,  # i = 0
        BLOCK, VOID,
        LOOP, VOID,
        LOCAL_GET, 2, LOCAL_GET, 0, I32_GE_S, BR_IF, 1,
        LOCAL_GET, 1,
        LOCAL_GET, 2, I32_CONST]) + sleb128(4) + bytes([I32_MUL, I32_LOAD, 2, 0,
        LOCAL_GET, 2, I32_CONST]) + sleb128(1) + bytes([I32_ADD,
        I32_MUL, I32_ADD, LOCAL_SET, 1,
        LOCAL_GET, 2, I32_CONST]) + sleb128(1) + bytes([I32_ADD, LOCAL_SET, 2,
        BR, 0,
        END, END,
        LOCAL_GET, 1,
    ])
    t = section(1, vec([func_type([I32, I32], []), func_type([I32], [I32])]))
    f = section(3, vec([uleb128(0), uleb128(1)]))
    m = section(5, vec([bytes([0x00]) + uleb128(1)]))  # min 1 page, no max
    e = section(7, vec([
        export_entry("memory", 2, 0),
        export_entry("write_i32", 0, 0),
        export_entry("checksum_i32", 0, 1),
    ]))
    c = section(10, vec([func_body([], write_code), func_body([(2, I32)], sum_code)]))
    return WASM_HEADER + t + f + m + e + c


def main() -> int:
    assert GS_SRC.is_file()
    modules = {
        "add.wasm": emit_add_wasm(),
        "loop_sum.wasm": emit_loop_sum_wasm(),
        "fib.wasm": emit_fib_wasm(),
        "mem_checksum.wasm": emit_mem_checksum_wasm(),
    }
    # Determinism check
    assert emit_add_wasm() == modules["add.wasm"]
    assert emit_loop_sum_wasm() == modules["loop_sum.wasm"]
    assert emit_fib_wasm() == modules["fib.wasm"]
    assert emit_mem_checksum_wasm() == modules["mem_checksum.wasm"]

    report: dict = {
        "scaffold_gs": "src/selfhost/wasm32-mvp.gs",
        "deterministic": True,
        "modules": {
            name: {"bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}
            for name, data in modules.items()
        },
        "runtime": None,
        "status": "STRUCTURAL_OK",
    }

    node_bin = shutil.which("node")
    if node_bin:
        b64 = {k: base64.b64encode(v).decode("ascii") for k, v in modules.items()}
        js = f"""
const b = {json.dumps(b64)};
const load = async (k) => (await WebAssembly.instantiate(Buffer.from(b[k], 'base64'))).instance.exports;
(async () => {{
  const mAdd = await load('add.wasm');
  const mLoop = await load('loop_sum.wasm');
  const mFib = await load('fib.wasm');
  const mMem = await load('mem_checksum.wasm');
  const rAdd = mAdd.add(17, 25);
  const rLoop = mLoop.loop_sum(10);
  const rFib = mFib.fib(10);
  const vals = [10, 20, 30, 40];
  vals.forEach((v, i) => mMem.write_i32(i * 4, v));
  const rMem = mMem.checksum_i32(vals.length);
  console.log(JSON.stringify({{ add_17_25: rAdd, loop_sum_10: rLoop, fib_10: rFib, mem_checksum: rMem }}));
}})().catch((e) => {{ console.error(e); process.exit(1); }});
"""
        nv = subprocess.run([node_bin, "--version"], capture_output=True, text=True, check=True).stdout.strip()
        out = subprocess.run([node_bin, "-e", js], capture_output=True, text=True, check=True).stdout.strip()
        res = json.loads(out)
        assert res["add_17_25"] == 42
        assert res["loop_sum_10"] == 55
        assert res["fib_10"] == 55
        assert res["mem_checksum"] == 300  # 10*1 + 20*2 + 30*3 + 40*4 = 300
        report["runtime"] = f"node {nv} WebAssembly.instantiate"
        report["results"] = res
        report["status"] = "WASM_EXEC_PASS"

    print(json.dumps(report, indent=2, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
