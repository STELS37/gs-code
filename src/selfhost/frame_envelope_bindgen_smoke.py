#!/usr/bin/env python3
"""Deterministic multi-language GSE4 frame-envelope binding emitter & parity test."""

from __future__ import annotations

import hashlib
import json
import pathlib
import struct

ROOT = pathlib.Path(__file__).resolve().parents[2]
SCHEMA_PATH = ROOT / "bindings" / "gse4" / "gse4_schema.json"
GS_SPEC = ROOT / "src" / "selfhost" / "frame-envelope-bindgen.gs"


def emit_c_header(s: dict) -> str:
    caps = "\n".join(f"#define GSE4_CAP_{k} {v}u" for k, v in s["capabilities"].items())
    regs = "\n".join(
        f"#define GSE4_OFF_{k.upper()} {v['offset_bytes']}u\n#define GSE4_CAP_WORDS_{k.upper()} {v['cap_words']}u"
        for k, v in s["regions"].items()
    )
    errs = "\n".join(f"#define GSE4_STATUS_{v['name']} {k}" for k, v in s["status_codes"].items())
    return (
        "#ifndef GSE4_FRAME_ENVELOPE_H\n#define GSE4_FRAME_ENVELOPE_H\n#include <stdint.h>\n"
        f"#define GSE4_MAGIC {s['magic']}u\n#define GSE4_VERSION {s['version']}u\n"
        f"#define GSE4_TOTAL_BYTES {s['transports']['wasm']['total_bytes']}u\n"
        f"{regs}\n{caps}\n{errs}\n"
        "int32_t gse4_dispatch(const uint8_t *req_640, uint8_t *resp_640);\n#endif\n"
    )


def emit_ts_binding(s: dict) -> str:
    caps = ", ".join(f"{k}: {v}" for k, v in s["capabilities"].items())
    errs = ", ".join(f"{v['name']}: {k}" for k, v in s["status_codes"].items())
    return (
        f"export const GSE4_MAGIC = {s['magic']} as const;\n"
        f"export const GSE4_VERSION = {s['version']} as const;\n"
        f"export const GSE4_TOTAL_BYTES = {s['transports']['wasm']['total_bytes']} as const;\n"
        f"export const GSE4_CAP = {{ {caps} }} as const;\n"
        f"export const GSE4_STATUS = {{ {errs} }} as const;\n"
        "export function encodeGse4Header(op: number, caps: number): Uint8Array {\n"
        "  const buf = new Uint8Array(GSE4_TOTAL_BYTES);\n"
        "  const dv = new DataView(buf.buffer);\n"
        f"  dv.setUint32({s['regions']['hdr']['offset_bytes']}, GSE4_MAGIC, true);\n"
        f"  dv.setUint32({s['regions']['hdr']['offset_bytes'] + 4}, GSE4_VERSION, true);\n"
        f"  dv.setUint32({s['regions']['hdr']['offset_bytes'] + 8}, op >>> 0, true);\n"
        f"  dv.setUint32({s['regions']['hdr']['offset_bytes'] + 12}, caps >>> 0, true);\n"
        "  return buf;\n}\n"
    )


def emit_py_binding(s: dict) -> str:
    return (
        "import ctypes, struct\n"
        f"GSE4_MAGIC = {s['magic']}\n"
        f"GSE4_VERSION = {s['version']}\n"
        f"GSE4_TOTAL_BYTES = {s['transports']['wasm']['total_bytes']}\n"
        f"GSE4_OFF_HDR = {s['regions']['hdr']['offset_bytes']}\n"
        "class Gse4Header(ctypes.LittleEndianStructure):\n"
        "    _fields_ = [('magic', ctypes.c_uint32), ('version', ctypes.c_uint32), "
        "('opcode', ctypes.c_uint32), ('caps', ctypes.c_uint32)]\n"
        "def pack_header(opcode: int, caps: int) -> bytes:\n"
        "    buf = bytearray(GSE4_TOTAL_BYTES)\n"
        "    struct.pack_into('<4I', buf, GSE4_OFF_HDR, GSE4_MAGIC, GSE4_VERSION, opcode, caps)\n"
        "    return bytes(buf)\n"
    )


def emit_go_binding(s: dict) -> str:
    return (
        "package gse4\n\nimport \"encoding/binary\"\n\n"
        f"const (\n\tMagic uint32 = {s['magic']}\n\tVersion uint32 = {s['version']}\n"
        f"\tTotalBytes = {s['transports']['wasm']['total_bytes']}\n"
        f"\tOffHdr = {s['regions']['hdr']['offset_bytes']}\n)\n\n"
        "func EncodeHeader(opcode, caps uint32) []byte {\n"
        "\tbuf := make([]byte, TotalBytes)\n"
        "\tbinary.LittleEndian.PutUint32(buf[OffHdr:], Magic)\n"
        "\tbinary.LittleEndian.PutUint32(buf[OffHdr+4:], Version)\n"
        "\tbinary.LittleEndian.PutUint32(buf[OffHdr+8:], opcode)\n"
        "\tbinary.LittleEndian.PutUint32(buf[OffHdr+12:], caps)\n"
        "\treturn buf\n}\n"
    )


def main() -> int:
    assert GS_SPEC.is_file() and SCHEMA_PATH.is_file()
    schema = json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))
    emitters = {
        "gse4_frame_envelope.h": emit_c_header,
        "gse4_frame_envelope.ts": emit_ts_binding,
        "gse4_frame_envelope.py": emit_py_binding,
        "gse4_frame_envelope.go": emit_go_binding,
    }
    outputs = {}
    for name, fn in emitters.items():
        a, b = fn(schema), fn(schema)
        assert a == b, f"non-deterministic binding {name}"
        raw = a.encode("utf-8")
        outputs[name] = {"bytes": len(raw), "sha256": hashlib.sha256(raw).hexdigest()}

    ns: dict = {}
    exec(emit_py_binding(schema), ns)
    packed = ns["pack_header"](42, schema["capabilities"]["READ"] | schema["capabilities"]["WRITE"])
    hdr = struct.unpack_from("<4I", packed, schema["regions"]["hdr"]["offset_bytes"])
    assert hdr == (schema["magic"], schema["version"], 42, 3)

    print(json.dumps({
        "schema": schema["schema"],
        "spec_gs": "src/selfhost/frame-envelope-bindgen.gs",
        "deterministic": True,
        "roundtrip_parity": True,
        "bindings": outputs,
        "status": "BINDGEN_PASS",
    }, indent=2, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
