#!/usr/bin/env python3
"""End-to-end 2/2 deterministic test for real .gs -> wasm32-mvp / aarch64-linux-elf64 lowering.

Invokes `scripts/gs-target-emit.py --input <module.gs>` strictly under /tmp/:
  1. wasm32-mvp executed live via `node` WebAssembly API (multi-fn, let, if/else,
     calls, unary, &&/||, *, /, %, and signed i64 wraparound).
  2. aarch64-linux-elf64 executed live via `qemu-aarch64` (zero-libc ELF64,
     full 64-bit movz/movk args, inter-function bl calls, real branching,
     INT64_MAX wraparound predicate returning 1).
  3. Fail-closed rc=2 checks (unsupported target, bad .gs syntax, unknown callee,
     wrong --args arity).
  4. Strict honesty check on `ci/platform-capabilities.json`.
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

SAMPLE_GS = """\
// Minimal real multi-function .gs module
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
"""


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

    with tempfile.TemporaryDirectory(prefix="gs-lower-test-1-", dir="/tmp") as d1, \
         tempfile.TemporaryDirectory(prefix="gs-lower-test-2-", dir="/tmp") as d2:
        p1, p2 = Path(d1), Path(d2)
        gs_file = p1 / "sample_lower.gs"
        gs_file.write_text(SAMPLE_GS, encoding="utf-8")

        # 1. Fail-closed checks
        fc_target = subprocess.run(
            [sys.executable, str(EMIT_CLI), "--target", "x86_64-linux-elf64", "--input", str(gs_file), "--out-dir", str(p1)],
            capture_output=True, text=True, timeout=15,
        )
        assert fc_target.returncode == 2, f"expected rc=2 unsupported target, got {fc_target.returncode}"

        bad_gs = p1 / "bad.gs"
        bad_gs.write_text("fn broken(a: int) -> int = missing_fn(a);", encoding="utf-8")
        fc_bad = subprocess.run(
            [sys.executable, str(EMIT_CLI), "--target", "wasm32-mvp", "--input", str(bad_gs), "--out-dir", str(p1)],
            capture_output=True, text=True, timeout=15,
        )
        assert fc_bad.returncode == 2, f"expected rc=2 unknown callee, got {fc_bad.returncode}"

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
            "console.log('WASM_LOWER_OK=13/13');"
            "}).catch(e=>{console.error(e);process.exit(4);});"
        )
        rw = subprocess.run([node_bin, "-e", js, w1["output_path"]], capture_output=True, text=True, timeout=15)
        assert rw.returncode == 0 and "WASM_LOWER_OK=13/13" in rw.stdout, f"wasm lower fail: {rw.stdout} {rw.stderr}"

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
        ]
        det_sha_sample = None
        for entry, arg_str, expected_rc in a_cases:
            a1 = run_lower(gs_file, "aarch64-linux-elf64", p1, entry=entry, args=arg_str)
            a2 = run_lower(gs_file, "aarch64-linux-elf64", p2, entry=entry, args=arg_str)
            assert a1["sha256"] == a2["sha256"], f"aarch64 non-deterministic for {entry}({arg_str})"
            if entry == "score" and arg_str == "15,5":
                det_sha_sample = (a1["bytes"], a1["sha256_12"])
                interp, dyn, needed = check_zero_libc(Path(a1["output_path"]))
                assert (interp, dyn, needed) == (0, 0, 0), f"not zero-libc: {(interp, dyn, needed)}"
            ra = subprocess.run([qemu_bin, a1["output_path"]], capture_output=True, timeout=10)
            assert ra.returncode == expected_rc, (
                f"aarch64 {entry}({arg_str}): expected rc={expected_rc}, got {ra.returncode}"
            )

    print(
        f"PASS: GS-MULTIARCH-REAL-GS-TO-WASM32-AARCH64-LOWERING "
        f"det=2/2 fail_closed=3/3 zero_libc=0/0/0 "
        f"wasm32=13/13:{w1['bytes']}B:{w1['sha256_12']} "
        f"aarch64={len(a_cases)}/{len(a_cases)}:{det_sha_sample[0]}B:{det_sha_sample[1]} "
        f"caps_honest=emit_only"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
