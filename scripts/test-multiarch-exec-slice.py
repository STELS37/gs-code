#!/usr/bin/env python3
"""End-to-end (2/2 deterministic) test calling `scripts/gs-target-emit.py --emit-exec-op`.

Verifies live runtime execution under `/tmp/` (zero new C, zero external assemblers):
1. `wasm32-mvp` emitted via `gs-target-emit.py --target wasm32-mvp --emit-exec-op {add,sub}`
   and executed live via `node` WebAssembly API (including INT64_MAX/INT64_MIN wraparound).
2. `aarch64-linux-elf64` emitted via `gs-target-emit.py --target aarch64-linux-elf64 --emit-exec-op {add,sub}`
   and executed live via `qemu-aarch64` (`19 + 23 == 42`, `100 - 37 == 63`).
3. Fail-closed check: `--target x86_64-linux-elf64 --emit-exec-op add` exits non-zero (rc=2).
4. `ci/platform-capabilities.json` stays strictly honest (`emit_only` / `exec_verified=false`
   for both `wasm32-mvp` and `aarch64-linux-elf64` until full GS IR lowering is implemented).
"""
from __future__ import annotations

import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EMIT_CLI = ROOT / "scripts" / "gs-target-emit.py"
CAPS_JSON = ROOT / "ci" / "platform-capabilities.json"


def emit_exec(target: str, op: str, out_dir: Path, a: int = 19, b: int = 23) -> dict:
    res = subprocess.run(
        [
            sys.executable, str(EMIT_CLI),
            "--target", target,
            "--emit-exec-op", op,
            "--exec-a", str(a),
            "--exec-b", str(b),
            "--out-dir", str(out_dir),
            "--json",
        ],
        capture_output=True,
        text=True,
        timeout=30,
        check=False,
    )
    assert res.returncode == 0, f"emit failed ({target}/{op}): {res.stdout}\n{res.stderr}"
    rows = json.loads(res.stdout)
    assert len(rows) == 1
    return rows[0]


def main() -> int:
    caps = json.loads(CAPS_JSON.read_text(encoding="utf-8"))
    for tname in ("wasm32-mvp", "aarch64-linux-elf64"):
        t = caps["targets"][tname]
        assert t["emitter_status"] == "emit_only", f"unexpected status for {tname}: {t}"
        assert t["exec_verified"] is False, f"unexpected exec_verified for {tname}: {t}"

    node_bin = shutil.which("node")
    qemu_bin = shutil.which("qemu-aarch64")
    assert node_bin, "node is required for wasm32-mvp execution"
    assert qemu_bin, "qemu-aarch64 is required for aarch64-linux-elf64 execution"

    with tempfile.TemporaryDirectory(prefix="gs-emit-wire-1-", dir="/tmp") as d1, \
         tempfile.TemporaryDirectory(prefix="gs-emit-wire-2-", dir="/tmp") as d2:
        p1, p2 = Path(d1), Path(d2)

        # Fail-closed check for unsupported --emit-exec-op target
        fc = subprocess.run(
            [sys.executable, str(EMIT_CLI), "--target", "x86_64-linux-elf64", "--emit-exec-op", "add", "--out-dir", str(p1)],
            capture_output=True,
            text=True,
            timeout=15,
        )
        assert fc.returncode == 2, f"expected rc=2 fail-closed, got {fc.returncode}"

        # 1. wasm32-mvp via gs-target-emit.py (2/2 det + live node execution)
        w_add1 = emit_exec("wasm32-mvp", "add", p1)
        w_add2 = emit_exec("wasm32-mvp", "add", p2)
        w_sub1 = emit_exec("wasm32-mvp", "sub", p1)
        w_sub2 = emit_exec("wasm32-mvp", "sub", p2)
        assert w_add1["sha256"] == w_add2["sha256"]
        assert w_sub1["sha256"] == w_sub2["sha256"]

        js = (
            "const fs=require('fs');"
            "const ba=fs.readFileSync(process.argv[1]);"
            "const bs=fs.readFileSync(process.argv[2]);"
            "if(!WebAssembly.validate(ba)||!WebAssembly.validate(bs)) process.exit(2);"
            "Promise.all([WebAssembly.instantiate(ba),WebAssembly.instantiate(bs)]).then(([a,s])=>{"
            "const add=a.instance.exports.eval_i64, sub=s.instance.exports.eval_i64;"
            "const eq=(g,e,l)=>{if(g!==e){console.error('FAIL',l,g,e);process.exit(3);}};"
            "eq(add(0n,0n),0n,'add0'); eq(add(19n,23n),42n,'add42'); eq(add(-5n,3n),-2n,'addneg');"
            "eq(add(9223372036854775807n,1n),-9223372036854775808n,'addwrap');"
            "eq(sub(100n,37n),63n,'sub63'); eq(sub(0n,1n),-1n,'subneg');"
            "eq(sub(-9223372036854775808n,1n),9223372036854775807n,'subwrap');"
            "console.log('WASM_WIRE_OK=7/7');"
            "}).catch(e=>{console.error(e);process.exit(4);});"
        )
        rw = subprocess.run([node_bin, "-e", js, w_add1["output_path"], w_sub1["output_path"]], capture_output=True, text=True, timeout=15)
        assert rw.returncode == 0 and "WASM_WIRE_OK=7/7" in rw.stdout, f"wasm failed: {rw.stdout} {rw.stderr}"

        # 2. aarch64-linux-elf64 via gs-target-emit.py (2/2 det + live qemu-aarch64 execution)
        a_add1 = emit_exec("aarch64-linux-elf64", "add", p1, 19, 23)
        a_add2 = emit_exec("aarch64-linux-elf64", "add", p2, 19, 23)
        a_sub1 = emit_exec("aarch64-linux-elf64", "sub", p1, 100, 37)
        a_sub2 = emit_exec("aarch64-linux-elf64", "sub", p2, 100, 37)
        assert a_add1["sha256"] == a_add2["sha256"]
        assert a_sub1["sha256"] == a_sub2["sha256"]

        ra = subprocess.run([qemu_bin, a_add1["output_path"]], capture_output=True, timeout=10)
        rs = subprocess.run([qemu_bin, a_sub1["output_path"]], capture_output=True, timeout=10)
        assert ra.returncode == 42, f"aarch64 add failed rc={ra.returncode}"
        assert rs.returncode == 63, f"aarch64 sub failed rc={rs.returncode}"

    print(
        f"PASS: GS-MULTIARCH-TARGET-EMIT-WASM32-AARCH64-WIRE det=2/2 fail_closed=rc2 "
        f"wasm32_add={w_add1['bytes']}B:{w_add1['sha256_12']} wasm32_sub={w_sub1['bytes']}B:{w_sub1['sha256_12']} "
        f"aarch64_add=42:{a_add1['sha256_12']} aarch64_sub=63:{a_sub1['sha256_12']} caps_honest=emit_only"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
