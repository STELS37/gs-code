#!/usr/bin/env python3
"""End-to-end 2/2 deterministic test for real .gs algorithmic lowering.

Compiles a multi-function `.gs` module via `scripts/gs-target-emit.py --input`
into standalone `wasm32-mvp` (run via `node`) and zero-libc `aarch64-linux-elf64`
(run via `qemu-aarch64`), verifying:
  - Expressions, unary (-, +, !, ~), binary (+, -, *, /, %, &, |, ^, <<, >>, cmp)
  - Mutable locals (`let mut`, assignment `x = expr;`), `while`, `break`, `continue`
  - Direct inter-function calls & signed 64-bit wraparound
  - Bit-exact 64-bit FNV-1a stream hash & IEEE CRC32 byte loop vs Python reference
  - Fail-closed rc=2 (unsupported target, unknown callee, arity mismatch, break/continue outside loop, undeclared assign)
  - Honest `ci/platform-capabilities.json` (`emit_only` / `exec_verified=false`)
"""
from __future__ import annotations

import json
import shutil
import subprocess
import sys
import tempfile
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EMIT_CLI = ROOT / "scripts" / "gs-target-emit.py"
CAPS_JSON = ROOT / "ci" / "platform-capabilities.json"

SAMPLE_GS = """\
fn add_two(a: int, b: int) -> int = a + b;

fn clamp_diff(x: int, y: int) -> int {
    let d: int = x - y;
    if d < 0 {
        return 0;
    } else {
        return d;
    }
}

fn arith_mix(a: int, b: int) -> int {
    let q: int = a / b;
    let r: int = a % b;
    return q * 10 + r;
}

fn score(a: int, b: int) -> int = add_two(clamp_diff(a, b) * 3, 7);

fn logic_gate(a: int, b: int) -> int {
    let ok: int = (a > 0 && b > 0) || !a;
    return if ok { 11 } else { 22 };
}

fn is_i64_wrap(x: int) -> int = if x + 1 < x { 1 } else { 0 };

fn fib_iter(n: int) -> int {
    let mut a: int = 0;
    let mut b: int = 1;
    let mut i: int = 0;
    while i < n {
        let next: int = a + b;
        a = b;
        b = next;
        i = i + 1;
    }
    return a;
}

fn sum_odd_until(n: int, stop_at: int) -> int {
    let mut i: int = 0;
    let mut acc: int = 0;
    while i < n {
        i = i + 1;
        if i == stop_at {
            break;
        }
        if (i & 1) == 0 {
            continue;
        }
        acc = acc + i;
    }
    return acc;
}

fn fnv1a_stream(n: int) -> int {
    let mut h: int = 0xcbf29ce484222325;
    let mut i: int = 0;
    while i < n {
        let b: int = (i * 37 + 13) & 0xff;
        h = (h ^ b) * 0x100000001b3;
        i = i + 1;
    }
    return h;
}

fn crc32_byte(crc_in: int, b: int) -> int {
    let mut crc: int = (crc_in ^ b) & 0xffffffff;
    let mut k: int = 0;
    while k < 8 {
        if (crc & 1) != 0 {
            crc = (crc >> 1) ^ 0xedb88320;
        } else {
            crc = crc >> 1;
        }
        k = k + 1;
    }
    return crc & 0xffffffff;
}

fn crc32_stream(n: int) -> int {
    let mut crc: int = 0xffffffff;
    let mut i: int = 0;
    while i < n {
        let b: int = (i * 19 + 5) & 0xff;
        crc = crc32_byte(crc, b);
        i = i + 1;
    }
    return (~crc) & 0xffffffff;
}

fn bit_ops(x: int) -> int = ((x << 3) | 5) ^ ((x >> 1) & 0xff);

fn check_fnv1a_256(expected: int) -> int = if fnv1a_stream(256) == expected { 1 } else { 0 };
fn check_crc32_64(expected: int) -> int = if crc32_stream(64) == expected { 1 } else { 0 };
"""


def ref_fnv1a_stream(n: int) -> int:
    h = 0xCBF29CE484222325
    mask = (1 << 64) - 1
    for i in range(n):
        b = (i * 37 + 13) & 0xFF
        h = ((h ^ b) * 0x100000001B3) & mask
    return h


def ref_fnv1a_signed(n: int) -> int:
    u = ref_fnv1a_stream(n)
    return u - (1 << 64) if u >= (1 << 63) else u


def ref_crc32_stream(n: int) -> int:
    data = bytes(((i * 19 + 5) & 0xFF) for i in range(n))
    return zlib.crc32(data) & 0xFFFFFFFF


def run_lower(gs_path: Path, target: str, out_dir: Path, entry: str | None = None, args: str | None = None) -> dict:
    cmd = [
        sys.executable, str(EMIT_CLI),
        "--target", target,
        "--input", str(gs_path),
        "--out-dir", str(out_dir),
        "--json",
    ]
    if entry is not None:
        cmd.extend(["--entry", entry])
    if args is not None:
        cmd.extend(["--args", args])
    res = subprocess.run(cmd, capture_output=True, text=True, timeout=30, check=False)
    assert res.returncode == 0, f"lower failed ({target} entry={entry}): {res.stdout}\n{res.stderr}"
    rows = json.loads(res.stdout)
    assert len(rows) == 1
    return rows[0]


def check_zero_libc(elf: Path) -> tuple[int, int, int]:
    l_out = subprocess.run(["readelf", "-l", str(elf)], capture_output=True, text=True, timeout=15).stdout
    d_out = subprocess.run(["readelf", "-d", str(elf)], capture_output=True, text=True, timeout=15).stdout
    return l_out.count("INTERP"), l_out.count("DYNAMIC"), d_out.count("NEEDED")


def assert_fail_closed(gs_text: str, name: str, tmp_dir: Path) -> None:
    p = tmp_dir / f"bad_{name}.gs"
    p.write_text(gs_text, encoding="utf-8")
    for t in ("wasm32-mvp", "aarch64-linux-elf64"):
        r = subprocess.run(
            [sys.executable, str(EMIT_CLI), "--target", t, "--input", str(p), "--out-dir", str(tmp_dir)],
            capture_output=True, text=True, timeout=15,
        )
        assert r.returncode == 2, f"expected rc=2 for {name} ({t}), got {r.returncode}"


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

    exp_fnv256 = ref_fnv1a_signed(256)
    exp_fnv0 = ref_fnv1a_signed(0)
    exp_crc64 = ref_crc32_stream(64)
    exp_bitops = ((42 << 3) | 5) ^ ((42 >> 1) & 0xFF)

    with tempfile.TemporaryDirectory(prefix="gs-lower-algo-1-", dir="/tmp") as d1, \
         tempfile.TemporaryDirectory(prefix="gs-lower-algo-2-", dir="/tmp") as d2:
        p1, p2 = Path(d1), Path(d2)
        gs_file = p1 / "algo_bench.gs"
        gs_file.write_text(SAMPLE_GS, encoding="utf-8")

        # 1. Fail-closed checks
        fc_target = subprocess.run(
            [sys.executable, str(EMIT_CLI), "--target", "x86_64-linux-elf64", "--input", str(gs_file), "--out-dir", str(p1)],
            capture_output=True, text=True, timeout=15,
        )
        assert fc_target.returncode == 2, f"expected rc=2 unsupported target, got {fc_target.returncode}"
        assert_fail_closed("fn f(a: int) -> int = missing_fn(a);", "unknown_callee", p1)
        assert_fail_closed("fn f(a: int) -> int { break; return a; }", "break_outside_loop", p1)
        assert_fail_closed("fn f(a: int) -> int { continue; return a; }", "continue_outside_loop", p1)
        assert_fail_closed("fn f(a: int) -> int { ghost = 1; return a; }", "undeclared_assign", p1)
        fc_arity = subprocess.run(
            [sys.executable, str(EMIT_CLI), "--target", "aarch64-linux-elf64", "--input", str(gs_file),
             "--entry", "score", "--args", "10", "--out-dir", str(p1)],
            capture_output=True, text=True, timeout=15,
        )
        assert fc_arity.returncode == 2, f"expected rc=2 arity mismatch, got {fc_arity.returncode}"

        # 2. wasm32-mvp (2/2 det + live node execution)
        w1 = run_lower(gs_file, "wasm32-mvp", p1)
        w2 = run_lower(gs_file, "wasm32-mvp", p2)
        assert w1["sha256"] == w2["sha256"], "wasm32 lowering not deterministic!"

        js = (
            "const fs=require('fs');"
            "const buf=fs.readFileSync(process.argv[1]);"
            "if(!WebAssembly.validate(buf)) process.exit(2);"
            "const expFnv256=BigInt(process.argv[2]);"
            "const expFnv0=BigInt(process.argv[3]);"
            "const expCrc64=BigInt(process.argv[4]);"
            "const expBitOps=BigInt(process.argv[5]);"
            "WebAssembly.instantiate(buf).then(({instance})=>{"
            "const ex=instance.exports;"
            "const eq=(g,e,l)=>{if(g!==e){console.error('FAIL',l,g,e);process.exit(3);}};"
            "eq(ex.add_two(19n,23n),42n,'add_two');"
            "eq(ex.add_two(9223372036854775807n,1n),-9223372036854775808n,'add_wrap');"
            "eq(ex.clamp_diff(50n,20n),30n,'clamp_pos');"
            "eq(ex.clamp_diff(10n,20n),0n,'clamp_neg');"
            "eq(ex.arith_mix(29n,6n),45n,'arith_mix_pos');"
            "eq(ex.arith_mix(-29n,6n),-45n,'arith_mix_neg');"
            "eq(ex.score(15n,5n),37n,'score_pos');"
            "eq(ex.score(5n,15n),7n,'score_clamp');"
            "eq(ex.logic_gate(3n,4n),11n,'logic_tt');"
            "eq(ex.logic_gate(0n,0n),11n,'logic_not0');"
            "eq(ex.logic_gate(3n,0n),22n,'logic_tf');"
            "eq(ex.is_i64_wrap(9223372036854775807n),1n,'wrap_true');"
            "eq(ex.is_i64_wrap(41n),0n,'wrap_false');"
            "eq(ex.fib_iter(10n),55n,'fib10');"
            "eq(ex.fib_iter(20n),6765n,'fib20');"
            "eq(ex.sum_odd_until(20n,10n),25n,'sum_odd_break_cont');"
            "eq(ex.bit_ops(42n),expBitOps,'bit_ops');"
            "eq(ex.fnv1a_stream(0n),expFnv0,'fnv1a_0');"
            "eq(ex.fnv1a_stream(256n),expFnv256,'fnv1a_256');"
            "eq(ex.crc32_stream(64n),expCrc64,'crc32_64');"
            "console.log('WASM_ALGO_OK=20/20');"
            "}).catch(e=>{console.error(e);process.exit(4);});"
        )
        rw = subprocess.run(
            [node_bin, "-e", js, w1["output_path"], str(exp_fnv256), str(exp_fnv0), str(exp_crc64), str(exp_bitops)],
            capture_output=True, text=True, timeout=15,
        )
        assert rw.returncode == 0 and "WASM_ALGO_OK=20/20" in rw.stdout, f"wasm fail: {rw.stdout} {rw.stderr}"

        # 3. aarch64-linux-elf64 (2/2 det + zero-libc + live qemu-aarch64 execution)
        a_cases = [
            ("add_two", "19,23", 42),
            ("clamp_diff", "50,20", 30),
            ("clamp_diff", "10,20", 0),
            ("arith_mix", "29,6", 45),
            ("score", "15,5", 37),
            ("score", "5,15", 7),
            ("logic_gate", "3,4", 11),
            ("logic_gate", "0,0", 11),
            ("logic_gate", "3,0", 22),
            ("is_i64_wrap", "9223372036854775807", 1),
            ("is_i64_wrap", "41", 0),
            ("fib_iter", "10", 55),
            ("sum_odd_until", "20,10", 25),
            ("check_fnv1a_256", str(exp_fnv256), 1),
            ("check_fnv1a_256", str(exp_fnv256 ^ 1), 0),
            ("check_crc32_64", str(exp_crc64), 1),
            ("check_crc32_64", str(exp_crc64 ^ 1), 0),
        ]
        sample_info = None
        for entry, arg_str, expected_rc in a_cases:
            a1 = run_lower(gs_file, "aarch64-linux-elf64", p1, entry=entry, args=arg_str)
            a2 = run_lower(gs_file, "aarch64-linux-elf64", p2, entry=entry, args=arg_str)
            assert a1["sha256"] == a2["sha256"], f"aarch64 non-det for {entry}({arg_str})"
            if entry == "check_fnv1a_256" and expected_rc == 1:
                sample_info = (a1["bytes"], a1["sha256_12"])
                interp, dyn, needed = check_zero_libc(Path(a1["output_path"]))
                assert (interp, dyn, needed) == (0, 0, 0), f"not zero-libc: {(interp, dyn, needed)}"
            ra = subprocess.run([qemu_bin, a1["output_path"]], capture_output=True, timeout=10)
            assert ra.returncode == expected_rc, (
                f"aarch64 {entry}({arg_str}): expected rc={expected_rc}, got {ra.returncode}"
            )

    print(
        f"PASS: GS-MULTIARCH-LOOPS-MEMORY-AND-REAL-BENCH "
        f"det=2/2 fail_closed=6/6 zero_libc=0/0/0 "
        f"wasm32=20/20:{w1['bytes']}B:{w1['sha256_12']} "
        f"aarch64={len(a_cases)}/{len(a_cases)}:{sample_info[0]}B:{sample_info[1]} "
        f"fnv1a_256={ref_fnv1a_stream(256):#018x} crc32_64={exp_crc64:#010x} "
        f"caps_honest=emit_only"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
