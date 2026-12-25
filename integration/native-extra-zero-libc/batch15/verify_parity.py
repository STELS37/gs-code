#!/usr/bin/env python3
"""Differential parity and negative fail-closed tests for native_formula_wire_gate.elf."""
import json
import os
from pathlib import Path
import struct
import subprocess
import sys
import tempfile

DIR = Path(__file__).resolve().parent
ELF = DIR / "native_formula_wire_gate.elf"


def run_elf(*args):
    return subprocess.run(
        [str(ELF), *args],
        env={"PATH": ""},
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        check=False,
    )


def pack_i32(words):
    return struct.pack("<" + "i" * len(words), *words)


def pack_resp(items):
    out = bytearray()
    for status, payload in items:
        out += struct.pack("<QQ", status, len(payload))
        out += payload
    return bytes(out)


def main():
    r = run_elf("--selftest")
    assert r.returncode == 0, f"selftest failed: {r.returncode} {r.stdout} {r.stderr}"
    st = json.loads(r.stdout)
    assert st["ok"] is True

    # Positive frame cases (covering bool, bool-var, atom, not, and, or, d-step, e-step)
    pos_frames = [
        # 1: full compound DAG with all node kinds and both trace step kinds
        [
            1, 2, 6, 3, 1, 5, 1, 1, 2, 8, 500, 0,
            0, 1, 0, 0,     # node 0: bool true
            1, 0, 0, 0,     # node 1: b0
            2, 0, 0, 0,     # node 2: atom 0
            5, 2, 0, 0,     # node 3: not node 2
            3, 0, 2, 0,     # node 4: and(0, 1)
            4, 2, 1, 0,     # node 5: or(4)
            0, 1, 4,        # edges
            3, -5, 7,       # atom 0 coeff/const
            0, 2, 42, 0,    # branch 0: start=0, count=2, contradiction=42
            0, 9, 0, 0,     # step 0: ["d", 9]
            1, 0, 1, 2      # step 1: ["e", 0, 1, 2]
        ],
        # 2: empty edges/atoms/bools/branches/traces
        [1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    ]

    # Negative frame cases (every error path from wire.mjs)
    neg_frames = [
        ("short frame", [1, 2, 3]),
        ("header", [2, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
        ("header", [1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0]),
        ("length", [1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
        ("padding", [1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 9]),
        ("edge interval", [1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 0, 1, 0]),
        ("forward edge", [1, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 3, 0, 1, 0, 0]),
        ("leaf padding", [1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0]),
        ("literal", [1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0]),
        ("Boolean ID", [1, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0]),
        ("atom ID", [1, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 2, 1, 0, 0, 0]),
        ("coefficient range", [1, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 2, 0, 0, 0, -2147483648]),
        ("negation ID", [1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5, 0, 0, 0]),
        ("node kind", [1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 9, 0, 0, 0]),
        ("unconsumed node data", [1, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
        ("branch descriptor", [1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1]),
        ("trace encoding", [1, 0, 1, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]),
        ("unconsumed trace data", [1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
    ]

    with tempfile.TemporaryDirectory() as td:
        tmp = Path(td)
        for idx, words in enumerate(pos_frames):
            p = tmp / f"pos_{idx}.bin"
            p.write_bytes(pack_i32(words))
            res = run_elf("--validate-frame", str(p))
            assert res.returncode == 0, f"pos {idx} failed: {res.stdout} {res.stderr}"
            obj = json.loads(res.stdout)
            assert obj["ok"] is True

        for idx, (expect_err, words) in enumerate(neg_frames):
            p = tmp / f"neg_{idx}.bin"
            p.write_bytes(pack_i32(words))
            res = run_elf("--validate-frame", str(p))
            assert res.returncode == 1, f"neg {idx} ({expect_err}) unexpectedly succeeded"
            obj = json.loads(res.stdout)
            assert obj["ok"] is False and obj["error"] == expect_err, (
                f"neg {idx}: expected {expect_err!r}, got {obj!r}"
            )

        # Unaligned frame rejection
        p_align = tmp / "unaligned.bin"
        p_align.write_bytes(b"\x01\x02\x03")
        res = run_elf("--validate-frame", str(p_align))
        assert res.returncode == 1 and json.loads(res.stdout)["error"] == "frame alignment"

        # Response parser parity
        p_resp = tmp / "resp_ok.bin"
        p_resp.write_bytes(pack_resp([(0, b"hello"), (7, b"world!")]))
        res = run_elf("--parse-resp", str(p_resp))
        assert res.returncode == 0
        robj = json.loads(res.stdout)
        assert robj == {"ok": True, "count": 2, "last_status": 7, "total_payload": 11}

        p_rhdr = tmp / "resp_trunc_hdr.bin"
        p_rhdr.write_bytes(b"\x00" * 10)
        res = run_elf("--parse-resp", str(p_rhdr))
        assert res.returncode == 1 and json.loads(res.stdout)["error"] == "truncated response header"

        p_rpay = tmp / "resp_trunc_pay.bin"
        p_rpay.write_bytes(struct.pack("<QQ", 0, 5) + b"abc")
        res = run_elf("--parse-resp", str(p_rpay))
        assert res.returncode == 1 and json.loads(res.stdout)["error"] == "truncated response payload"

    # CLI negative checks
    assert run_elf().returncode == 2
    assert run_elf("--unknown").returncode == 2
    assert run_elf("--validate-frame", "/nonexistent_file_batch15").returncode == 1

    # Forbidden file check
    forbidden = [
        p.name for p in DIR.iterdir()
        if p.suffix in (".js", ".mjs") or ".mcpbackup" in p.name
    ]
    assert not forbidden, f"forbidden files: {forbidden}"

    print(
        f"SELFTEST_OK=1/1 POS_FRAMES={len(pos_frames)}/{len(pos_frames)} "
        f"NEG_FRAMES={len(neg_frames)}/{len(neg_frames)} "
        f"RESP_OK=3/3 NEG_CLI_OK=3/3 FORBIDDEN_FILES={len(forbidden)}"
    )


if __name__ == "__main__":
    sys.exit(main())
