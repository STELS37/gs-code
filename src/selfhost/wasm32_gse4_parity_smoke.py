#!/usr/bin/env python3
"""Deterministic Wasm32 MVP GSE4 640-byte frame-envelope round-trip parity smoke test.

Emits a minimal Wasm 1.0 MVP module (1 linear memory page, exported `memory` and
`encode_header(opcode: i32, caps: i32) -> i32`) directly from bindings/gse4/gse4_schema.json,
verifies double-emission SHA-256 determinism, executes it live under Node v22 WebAssembly,
and asserts exact 640-byte envelope SHA-256 parity with C, TS, Python, Go, and Rust.
Zero .wasm binaries are written into or committed to Git.
"""
from __future__ import annotations

import hashlib
import json
import shutil
import struct
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SCHEMA_PATH = ROOT / "bindings" / "gse4" / "gse4_schema.json"
EXPECTED_FRAME_SHA256 = "d2bc5fa0e759f2ec72235b68e7b1e85f6d6efe9fe730e0ce0df8baba36fc1721"


def uleb128(v: int) -> bytes:
    assert v >= 0
    out = bytearray()
    while True:
        b = v & 0x7F
        v >>= 7
        if v:
            out.append(b | 0x80)
        else:
            out.append(b)
            return bytes(out)


def sleb128_i32(v: int) -> bytes:
    out = bytearray()
    while True:
        b = v & 0x7F
        v >>= 7
        if (v == 0 and (b & 0x40) == 0) or (v == -1 and (b & 0x40) != 0):
            out.append(b)
            return bytes(out)
        out.append(b | 0x80)


def wasm_section(sec_id: int, payload: bytes) -> bytes:
    return bytes([sec_id]) + uleb128(len(payload)) + payload


def wasm_str(s: str) -> bytes:
    raw = s.encode("utf-8")
    return uleb128(len(raw)) + raw


def emit_gse4_wasm(schema: dict) -> bytes:
    magic = int(schema["magic"])
    version = int(schema["version"])
    off_hdr = int(schema["regions"]["hdr"]["offset_bytes"])
    total_bytes = int(schema["transports"]["wasm"]["total_bytes"])

    # Type section: (i32, i32) -> (i32)
    sec_type = wasm_section(1, uleb128(1) + b"\x60" + uleb128(2) + b"\x7f\x7f" + uleb128(1) + b"\x7f")
    # Function section: 1 func of type 0
    sec_func = wasm_section(3, uleb128(1) + uleb128(0))
    # Memory section: min=1 page (65536 B)
    sec_mem = wasm_section(5, uleb128(1) + b"\x00" + uleb128(1))
    # Export section: "memory" (mem 0), "encode_header" (func 0)
    sec_exp = wasm_section(
        7,
        uleb128(2)
        + wasm_str("memory") + b"\x02" + uleb128(0)
        + wasm_str("encode_header") + b"\x00" + uleb128(0),
    )
    # Code body:
    #   i32.store off_hdr+0,  magic
    #   i32.store off_hdr+4,  version
    #   i32.store off_hdr+8,  local.get 0 (opcode)
    #   i32.store off_hdr+12, local.get 1 (caps)
    #   return total_bytes
    def i32_store(offset: int) -> bytes:
        return b"\x36\x02" + uleb128(offset)

    body = (
        uleb128(0)  # 0 extra locals
        + b"\x41" + sleb128_i32(0) + b"\x41" + sleb128_i32(magic) + i32_store(off_hdr + 0)
        + b"\x41" + sleb128_i32(0) + b"\x41" + sleb128_i32(version) + i32_store(off_hdr + 4)
        + b"\x41" + sleb128_i32(0) + b"\x20\x00" + i32_store(off_hdr + 8)
        + b"\x41" + sleb128_i32(0) + b"\x20\x01" + i32_store(off_hdr + 12)
        + b"\x41" + sleb128_i32(total_bytes)
        + b"\x0b"  # end
    )
    sec_code = wasm_section(10, uleb128(1) + uleb128(len(body)) + body)
    return b"\x00asm\x01\x00\x00\x00" + sec_type + sec_func + sec_mem + sec_exp + sec_code


def main() -> int:
    schema = json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))
    wasm_a = emit_gse4_wasm(schema)
    wasm_b = emit_gse4_wasm(schema)
    assert wasm_a == wasm_b, "non-deterministic wasm emission"
    wasm_sha = hashlib.sha256(wasm_a).hexdigest()

    opcode = 42
    caps = schema["capabilities"]["READ"] | schema["capabilities"]["WRITE"]
    expected = bytearray(schema["transports"]["wasm"]["total_bytes"])
    struct.pack_into("<4I", expected, schema["regions"]["hdr"]["offset_bytes"], schema["magic"], schema["version"], opcode, caps)
    expected_sha = hashlib.sha256(expected).hexdigest()
    assert expected_sha == EXPECTED_FRAME_SHA256

    node = shutil.which("node")
    assert node, "node is required for live Wasm32 parity execution"

    with tempfile.TemporaryDirectory(prefix="wasm_gse4_") as td:
        d = Path(td)
        wp = d / "gse4_encoder.wasm"
        wp.write_bytes(wasm_a)
        js = d / "run.mjs"
        js.write_text(
            "import fs from 'node:fs';\n"
            "import crypto from 'node:crypto';\n"
            "const bytes = fs.readFileSync(process.argv[2]);\n"
            "const { instance } = await WebAssembly.instantiate(bytes);\n"
            f"const n = instance.exports.encode_header({opcode}, {caps});\n"
            "const slice = new Uint8Array(instance.exports.memory.buffer, 0, n);\n"
            "const sha = crypto.createHash('sha256').update(slice).digest('hex');\n"
            "console.log(JSON.stringify({ bytes: n, sha256: sha }));\n",
            encoding="utf-8",
        )
        out = json.loads(subprocess.check_output([node, str(js), str(wp)], text=True).strip())

    assert out["bytes"] == 640, f"unexpected frame bytes: {out}"
    assert out["sha256"] == EXPECTED_FRAME_SHA256, f"Wasm32 parity mismatch: {out['sha256']} != {EXPECTED_FRAME_SHA256}"

    print(json.dumps({
        "status": "WASM32_GSE4_PARITY_PASS",
        "node_version": subprocess.check_output([node, "--version"], text=True).strip(),
        "wasm_bytes": len(wasm_a),
        "wasm_sha256": wasm_sha,
        "deterministic": True,
        "frame_bytes": out["bytes"],
        "frame_sha256": out["sha256"],
        "matches_6lang_parity": True,
    }, indent=2, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
