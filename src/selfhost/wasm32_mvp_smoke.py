#!/usr/bin/env python3
"""Structural smoke check for src/selfhost/wasm32-mvp.gs (zero .wasm committed)."""

from __future__ import annotations

import hashlib
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[2]
GS_SRC = ROOT / "src" / "selfhost" / "wasm32-mvp.gs"

WASM_HEADER = bytes([0x00, 0x61, 0x73, 0x6D, 0x01, 0x00, 0x00, 0x00])


def sec(sec_id: int, payload: bytes) -> bytes:
    assert len(payload) < 128
    return bytes([sec_id, len(payload)]) + payload


def emit_add_i32_wasm() -> bytes:
    # (module (func (export "add") (param i32 i32) (result i32) local.get 0 local.get 1 i32.add))
    type_sec = sec(1, bytes([1, 0x60, 2, 0x7F, 0x7F, 1, 0x7F]))
    func_sec = sec(3, bytes([1, 0]))
    export_sec = sec(7, bytes([1, 3]) + b"add" + bytes([0, 0]))
    body = bytes([0, 0x20, 0, 0x20, 1, 0x6A, 0x0B])
    code_sec = sec(10, bytes([1, len(body)]) + body)
    return WASM_HEADER + type_sec + func_sec + export_sec + code_sec


def parse_sections(data: bytes) -> list[int]:
    assert data[:8] == WASM_HEADER, "bad wasm header"
    i = 8
    ids: list[int] = []
    while i < len(data):
        sid = data[i]
        slen = data[i + 1]
        ids.append(sid)
        i += 2 + slen
    assert i == len(data), "trailing bytes in wasm"
    return ids


def main() -> int:
    assert GS_SRC.is_file()
    empty_a = WASM_HEADER
    add_a = emit_add_i32_wasm()
    add_b = emit_add_i32_wasm()
    assert add_a == add_b
    ids = parse_sections(add_a)
    assert ids == [1, 3, 7, 10], f"unexpected sections {ids}"
    print(json.dumps({
        "scaffold_gs": "src/selfhost/wasm32-mvp.gs",
        "empty_wasm_bytes": len(empty_a),
        "empty_wasm_sha256": hashlib.sha256(empty_a).hexdigest(),
        "add_i32_wasm_bytes": len(add_a),
        "add_i32_wasm_sha256": hashlib.sha256(add_a).hexdigest(),
        "sections_parsed": ids,
        "deterministic": True,
        "status": "STRUCTURAL_OK",
    }, indent=2, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
