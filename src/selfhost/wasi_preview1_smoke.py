#!/usr/bin/env python3
"""Emit and live-execute WASI Preview 1 modules under Node `node:wasi`.

Zero mocks, zero .wasm binaries committed to Git:
  1. wasi_stdout_exit.wasm : fd_write(1, "WASI_GS_OK\\n") + proc_exit(0)
  2. wasi_exit7.wasm       : proc_exit(7)
  3. wasi_args_clock.wasm  : args_sizes_get + args_get + clock_time_get(MONOTONIC)
                             -> verifies argc==2 and ts>0, prints "WASI_ARGS_CLOCK_OK\\n"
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
I32, I64, VOID, FUNC = 0x7F, 0x7E, 0x40, 0x60
IF, ELSE, END, CALL, DROP = 0x04, 0x05, 0x0B, 0x10, 0x1A
I32_LOAD, I64_LOAD, I32_STORE = 0x28, 0x29, 0x36
I32_CONST, I64_CONST = 0x41, 0x42
I32_EQ, I64_EQZ = 0x46, 0x50


def uleb128(n: int) -> bytes:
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


def import_func(mod: str, name: str, type_idx: int) -> bytes:
    mb, nb = mod.encode("utf-8"), name.encode("utf-8")
    return uleb128(len(mb)) + mb + uleb128(len(nb)) + nb + bytes([0x00]) + uleb128(type_idx)


def export_entry(name: str, kind: int, idx: int) -> bytes:
    nb = name.encode("utf-8")
    return uleb128(len(nb)) + nb + bytes([kind]) + uleb128(idx)


def data_seg(mem_offset: int, payload: bytes) -> bytes:
    return bytes([0x00, I32_CONST]) + sleb128(mem_offset) + bytes([END]) + uleb128(len(payload)) + payload


def func_body(locals_spec: list[tuple[int, int]], code: bytes) -> bytes:
    loc = vec([uleb128(c) + bytes([ty]) for c, ty in locals_spec])
    raw = loc + code + bytes([END])
    return uleb128(len(raw)) + raw


def emit_wasi_stdout_exit(msg: bytes = b"WASI_GS_OK\n") -> bytes:
    t = section(1, vec([
        func_type([I32, I32, I32, I32], [I32]),
        func_type([I32], []),
        func_type([], []),
    ]))
    imp = section(2, vec([
        import_func("wasi_snapshot_preview1", "fd_write", 0),
        import_func("wasi_snapshot_preview1", "proc_exit", 1),
    ]))
    f = section(3, vec([uleb128(2)]))
    m = section(5, vec([bytes([0x00]) + uleb128(1)]))
    e = section(7, vec([export_entry("memory", 2, 0), export_entry("_start", 0, 2)]))
    code = (
        bytes([I32_CONST]) + sleb128(0) + bytes([I32_CONST]) + sleb128(16) + bytes([I32_STORE, 2, 0]) +
        bytes([I32_CONST]) + sleb128(4) + bytes([I32_CONST]) + sleb128(len(msg)) + bytes([I32_STORE, 2, 0]) +
        bytes([I32_CONST]) + sleb128(1) + bytes([I32_CONST]) + sleb128(0) +
        bytes([I32_CONST]) + sleb128(1) + bytes([I32_CONST]) + sleb128(8) +
        bytes([CALL, 0, DROP]) +
        bytes([I32_CONST]) + sleb128(0) + bytes([CALL, 1])
    )
    c = section(10, vec([func_body([], code)]))
    d = section(11, vec([data_seg(16, msg)]))
    return WASM_HEADER + t + imp + f + m + e + c + d


def emit_wasi_exit_code(exit_code: int) -> bytes:
    t = section(1, vec([func_type([I32], []), func_type([], [])]))
    imp = section(2, vec([import_func("wasi_snapshot_preview1", "proc_exit", 0)]))
    f = section(3, vec([uleb128(1)]))
    m = section(5, vec([bytes([0x00]) + uleb128(1)]))
    e = section(7, vec([export_entry("memory", 2, 0), export_entry("_start", 0, 1)]))
    code = bytes([I32_CONST]) + sleb128(exit_code) + bytes([CALL, 0])
    c = section(10, vec([func_body([], code)]))
    return WASM_HEADER + t + imp + f + m + e + c


def emit_wasi_args_clock(msg: bytes = b"WASI_ARGS_CLOCK_OK\n") -> bytes:
    t = section(1, vec([
        func_type([I32, I32, I32, I32], [I32]),
        func_type([I32], []),
        func_type([I32, I32], [I32]),
        func_type([I32, I32], [I32]),
        func_type([I32, I64, I32], [I32]),
        func_type([], []),
    ]))
    imp = section(2, vec([
        import_func("wasi_snapshot_preview1", "fd_write", 0),
        import_func("wasi_snapshot_preview1", "proc_exit", 1),
        import_func("wasi_snapshot_preview1", "args_sizes_get", 2),
        import_func("wasi_snapshot_preview1", "args_get", 3),
        import_func("wasi_snapshot_preview1", "clock_time_get", 4),
    ]))
    f = section(3, vec([uleb128(5)]))
    m = section(5, vec([bytes([0x00]) + uleb128(1)]))
    e = section(7, vec([export_entry("memory", 2, 0), export_entry("_start", 0, 5)]))
    code = (
        bytes([I32_CONST]) + sleb128(64) + bytes([I32_CONST]) + sleb128(68) + bytes([CALL, 2, DROP]) +
        bytes([I32_CONST]) + sleb128(128) + bytes([I32_CONST]) + sleb128(256) + bytes([CALL, 3, DROP]) +
        bytes([I32_CONST]) + sleb128(1) + bytes([I64_CONST]) + sleb128(0) + bytes([I32_CONST]) + sleb128(512) + bytes([CALL, 4, DROP]) +
        bytes([I32_CONST]) + sleb128(64) + bytes([I32_LOAD, 2, 0]) + bytes([I32_CONST]) + sleb128(2) + bytes([I32_EQ, IF, VOID, ELSE]) +
        bytes([I32_CONST]) + sleb128(21) + bytes([CALL, 1, END]) +
        bytes([I32_CONST]) + sleb128(512) + bytes([I64_LOAD, 3, 0, I64_EQZ, IF, VOID]) +
        bytes([I32_CONST]) + sleb128(22) + bytes([CALL, 1, END]) +
        bytes([I32_CONST]) + sleb128(0) + bytes([I32_CONST]) + sleb128(16) + bytes([I32_STORE, 2, 0]) +
        bytes([I32_CONST]) + sleb128(4) + bytes([I32_CONST]) + sleb128(len(msg)) + bytes([I32_STORE, 2, 0]) +
        bytes([I32_CONST]) + sleb128(1) + bytes([I32_CONST]) + sleb128(0) +
        bytes([I32_CONST]) + sleb128(1) + bytes([I32_CONST]) + sleb128(8) +
        bytes([CALL, 0, DROP]) +
        bytes([I32_CONST]) + sleb128(0) + bytes([CALL, 1])
    )
    c = section(10, vec([func_body([], code)]))
    d = section(11, vec([data_seg(16, msg)]))
    return WASM_HEADER + t + imp + f + m + e + c + d


def main() -> int:
    assert GS_SRC.is_file()
    mods = {
        "wasi_stdout_exit.wasm": emit_wasi_stdout_exit(),
        "wasi_exit7.wasm": emit_wasi_exit_code(7),
        "wasi_args_clock.wasm": emit_wasi_args_clock(),
    }
    assert emit_wasi_stdout_exit() == mods["wasi_stdout_exit.wasm"]
    assert emit_wasi_exit_code(7) == mods["wasi_exit7.wasm"]
    assert emit_wasi_args_clock() == mods["wasi_args_clock.wasm"]

    node_bin = shutil.which("node")
    assert node_bin, "node is required for live WASI preview1 verification"
    nv = subprocess.run([node_bin, "--version"], capture_output=True, text=True, check=True).stdout.strip()

    def run_wasi(wasm_bytes: bytes, args: list[str]) -> tuple[int, str]:
        b64 = base64.b64encode(wasm_bytes).decode("ascii")
        js = (
            "import { WASI } from 'node:wasi';\n"
            f"const wasi = new WASI({{ version: 'preview1', returnOnExit: false, args: {json.dumps(args)} }});\n"
            f"const mod = await WebAssembly.compile(Buffer.from('{b64}', 'base64'));\n"
            "const inst = await WebAssembly.instantiate(mod, wasi.getImportObject());\n"
            "wasi.start(inst);\n"
        )
        p = subprocess.run([node_bin, "--input-type=module", "-e", js], capture_output=True, text=True, check=False)
        return p.returncode, p.stdout

    rc1, out1 = run_wasi(mods["wasi_stdout_exit.wasm"], ["gs_wasi"])
    rc2, out2 = run_wasi(mods["wasi_exit7.wasm"], ["gs_wasi"])
    rc3, out3 = run_wasi(mods["wasi_args_clock.wasm"], ["gs_wasi", "GS_ARG_OK"])

    assert rc1 == 0 and out1 == "WASI_GS_OK\n", f"stdout_exit rc={rc1} out={out1!r}"
    assert rc2 == 7, f"exit7 rc={rc2}"
    assert rc3 == 0 and out3 == "WASI_ARGS_CLOCK_OK\n", f"args_clock rc={rc3} out={out3!r}"

    print(json.dumps({
        "runtime": f"node {nv} node:wasi (preview1)",
        "deterministic": True,
        "modules": {
            k: {"bytes": len(v), "sha256": hashlib.sha256(v).hexdigest()}
            for k, v in mods.items()
        },
        "results": {
            "wasi_stdout_exit": {"rc": rc1, "stdout": out1},
            "wasi_exit7": {"rc": rc2},
            "wasi_args_clock": {"rc": rc3, "stdout": out3},
        },
        "status": "WASI_PREVIEW1_PASS",
    }, indent=2, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
