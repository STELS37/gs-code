#!/usr/bin/env python3
"""End-to-end 2/2 deterministic test for real .gs algorithmic & linear-memory I/O lowering.

Compiles two `.gs` modules via `scripts/gs-target-emit.py --input` into standalone
`wasm32-mvp` (run via `node`) and zero-libc `aarch64-linux-elf64` (run via `qemu-aarch64`):
  1. Pure-compute `algo_bench.gs` (zero Wasm imports, zero RW segment):
     - expressions, unary (-, +, !, ~), binary (+, -, *, /, %, &, |, ^, <<, >>, cmp)
     - mutable locals (`let mut`, `x = expr;`), `while`, `break`, `continue`
     - direct inter-function calls & signed 64-bit wraparound
     - bit-exact 64-bit FNV-1a stream hash & IEEE CRC32 vs Python reference
  2. Linear-memory & stdout I/O `io_stream.gs` (64 KiB bounds-checked memory):
     - `mem_write_u8` / `mem_read_u8`, `mem_write_u64` / `mem_read_u64`
     - `io_write_stdout` (real AArch64 `SYS_write(64)` + Wasm `env.io_write`)
     - bit-exact 14-byte framed output (`b"GS-IO:" + struct.pack("<Q", fnv1a_256)`)
     - fail-closed OOB traps on both targets (`unreachable` / exit `139`)
  3. Fail-closed rc=2 compile checks & honest `ci/platform-capabilities.json`.
"""
from __future__ import annotations

import json
import shutil
import struct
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

IO_STREAM_GS = """\
fn fnv1a_buf(addr: int, n: int) -> int {
    let mut h: int = 0xcbf29ce484222325;
    let mut i: int = 0;
    while i < n {
        let b: int = mem_read_u8(addr + i);
        h = (h ^ b) * 0x100000001b3;
        i = i + 1;
    }
    return h;
}

fn stream_hash_frame(n: int) -> int {
    // Fill buffer at offset 128 with synthesized bytes
    let mut i: int = 0;
    while i < n {
        mem_write_u8(128 + i, (i * 37 + 13) & 0xff);
        i = i + 1;
    }
    let h: int = fnv1a_buf(128, n);
    // Write 14-byte frame at offset 0: "GS-IO:" + u64_le(h)
    mem_write_u8(0, 71);  // 'G'
    mem_write_u8(1, 83);  // 'S'
    mem_write_u8(2, 45);  // '-'
    mem_write_u8(3, 73);  // 'I'
    mem_write_u8(4, 79);  // 'O'
    mem_write_u8(5, 58);  // ':'
    mem_write_u64(6, h);
    let _rt: int = mem_read_u64(6);
    if _rt != h {
        return 99;
    }
    let wrote: int = io_write_stdout(0, 14);
    return wrote;
}

fn oob_read_neg() -> int = mem_read_u8(-1);
fn oob_write_hi() -> int = mem_write_u8(65536, 1);
fn oob_read_u64_edge() -> int = mem_read_u64(65530);
fn oob_write_stdout_edge() -> int = io_write_stdout(65530, 16);
"""

FRAME_RPC_GS = """\
fn read_u32_le(addr: int) -> int {
    return mem_read_u8(addr)
        | (mem_read_u8(addr + 1) << 8)
        | (mem_read_u8(addr + 2) << 16)
        | (mem_read_u8(addr + 3) << 24);
}

fn fnv1a_slice(addr: int, n: int) -> int {
    let mut h: int = 0xcbf29ce484222325;
    let mut i: int = 0;
    while i < n {
        h = (h ^ mem_read_u8(addr + i)) * 0x100000001b3;
        i = i + 1;
    }
    return h;
}

fn handle_frame() -> int {
    let n: int = io_read_stdin(0, 512);
    if n < 8 {
        return 3;
    }
    let magic: int = read_u32_le(0);
    if magic != 0x31465347 {  // "GSF1"
        return 3;
    }
    let plen: int = read_u32_le(4);
    if plen < 0 || plen > 504 || n < 8 + plen {
        return 3;
    }
    let h: int = fnv1a_slice(8, plen);
    // Response at offset 1024: "GSR1" + u32_le(plen) + u64_le(h) = 16 bytes
    mem_write_u8(1024, 71);   // 'G'
    mem_write_u8(1025, 83);   // 'S'
    mem_write_u8(1026, 82);   // 'R'
    mem_write_u8(1027, 49);   // '1'
    mem_write_u8(1028, plen & 0xff);
    mem_write_u8(1029, (plen >> 8) & 0xff);
    mem_write_u8(1030, (plen >> 16) & 0xff);
    mem_write_u8(1031, (plen >> 24) & 0xff);
    mem_write_u64(1032, h);
    let wrote: int = io_write_stdout(1024, 16);
    if wrote != 16 {
        return 4;
    }
    return 0;
}

fn oob_read_stdin_edge() -> int = io_read_stdin(65530, 16);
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
    cap_statuses = {}
    for tname in ("wasm32-mvp", "aarch64-linux-elf64"):
        t = caps["targets"][tname]
        st = t["emitter_status"]
        assert st in ("emit_only", "exec_slice_pure_scalar", "exec_slice_linear_mem_io"), f"unexpected status for {tname}: {t}"
        exp_ev = st in ("exec_slice_pure_scalar", "exec_slice_linear_mem_io")
        assert t["exec_verified"] is exp_ev, f"unexpected exec_verified for {tname}: {t}"
        cap_statuses[tname] = st

    node_bin = shutil.which("node")
    qemu_bin = shutil.which("qemu-aarch64")
    assert node_bin, "node is required for wasm32-mvp execution"
    assert qemu_bin, "qemu-aarch64 is required for aarch64-linux-elf64 execution"

    exp_fnv256_u64 = ref_fnv1a_stream(256)
    exp_fnv256 = ref_fnv1a_signed(256)
    exp_fnv0 = ref_fnv1a_signed(0)
    exp_crc64 = ref_crc32_stream(64)
    exp_bitops = ((42 << 3) | 5) ^ ((42 >> 1) & 0xFF)
    exp_frame = b"GS-IO:" + struct.pack("<Q", exp_fnv256_u64)

    with tempfile.TemporaryDirectory(prefix="gs-lower-io-1-", dir="/tmp") as d1, \
         tempfile.TemporaryDirectory(prefix="gs-lower-io-2-", dir="/tmp") as d2:
        p1, p2 = Path(d1), Path(d2)
        gs_file = p1 / "algo_bench.gs"
        gs_file.write_text(SAMPLE_GS, encoding="utf-8")
        io_file = p1 / "io_stream.gs"
        io_file.write_text(IO_STREAM_GS, encoding="utf-8")

        # 1. Compile-time fail-closed checks
        fc_target = subprocess.run(
            [sys.executable, str(EMIT_CLI), "--target", "x86_64-linux-elf64", "--input", str(gs_file), "--out-dir", str(p1)],
            capture_output=True, text=True, timeout=15,
        )
        assert fc_target.returncode == 2
        assert_fail_closed("fn f(a: int) -> int = missing_fn(a);", "unknown_callee", p1)
        assert_fail_closed("fn f(a: int) -> int { break; return a; }", "break_outside_loop", p1)
        assert_fail_closed("fn f(a: int) -> int { continue; return a; }", "continue_outside_loop", p1)
        assert_fail_closed("fn f(a: int) -> int { ghost = 1; return a; }", "undeclared_assign", p1)
        assert_fail_closed("fn mem_read_u8(a: int) -> int = a;", "redefine_builtin", p1)
        fc_arity = subprocess.run(
            [sys.executable, str(EMIT_CLI), "--target", "aarch64-linux-elf64", "--input", str(gs_file),
             "--entry", "score", "--args", "10", "--out-dir", str(p1)],
            capture_output=True, text=True, timeout=15,
        )
        assert fc_arity.returncode == 2

        # 2. Pure-compute algo_bench.gs (zero imports, zero RW segment)
        w1 = run_lower(gs_file, "wasm32-mvp", p1)
        w2 = run_lower(gs_file, "wasm32-mvp", p2)
        assert w1["sha256"] == w2["sha256"]
        assert w1["meta"]["uses_memory"] is False

        js_algo = (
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
            "eq(ex.sum_odd_until(20n,10n),25n,'sum_odd');"
            "eq(ex.bit_ops(42n),expBitOps,'bit_ops');"
            "eq(ex.fnv1a_stream(0n),expFnv0,'fnv1a_0');"
            "eq(ex.fnv1a_stream(256n),expFnv256,'fnv1a_256');"
            "eq(ex.crc32_stream(64n),expCrc64,'crc32_64');"
            "console.log('WASM_ALGO_OK=20/20');"
            "}).catch(e=>{console.error(e);process.exit(4);});"
        )
        rw = subprocess.run(
            [node_bin, "-e", js_algo, w1["output_path"], str(exp_fnv256), str(exp_fnv0), str(exp_crc64), str(exp_bitops)],
            capture_output=True, text=True, timeout=15,
        )
        assert rw.returncode == 0 and "WASM_ALGO_OK=20/20" in rw.stdout, f"wasm algo fail: {rw.stdout} {rw.stderr}"

        # 3. Linear-memory & stdout I/O io_stream.gs on wasm32-mvp
        wi1 = run_lower(io_file, "wasm32-mvp", p1)
        wi2 = run_lower(io_file, "wasm32-mvp", p2)
        assert wi1["sha256"] == wi2["sha256"]
        assert wi1["meta"]["uses_memory"] is True and wi1["meta"]["uses_io_write"] is True

        js_io = (
            "const fs=require('fs');"
            "const buf=fs.readFileSync(process.argv[1]);"
            "if(!WebAssembly.validate(buf)) process.exit(2);"
            "let memRef=null; let captured=Buffer.alloc(0);"
            "const imports={env:{io_write:(ptr,len)=>{"
            "const slice=Buffer.from(new Uint8Array(memRef.buffer,ptr,len));"
            "captured=Buffer.concat([captured,slice]); return len;"
            "}}};"
            "WebAssembly.instantiate(buf,imports).then(({instance})=>{"
            "const ex=instance.exports; memRef=ex.memory;"
            "const wrote=ex.stream_hash_frame(256n);"
            "if(wrote!==14n) process.exit(3);"
            "process.stdout.write(captured);"
            "for(const fn of ['oob_read_neg','oob_write_hi','oob_read_u64_edge','oob_write_stdout_edge']){"
            "let trapped=false; try{ex[fn]();}catch(e){trapped=true;}"
            "if(!trapped){console.error('NO_TRAP',fn);process.exit(4);}"
            "}"
            "}).catch(e=>{console.error(e);process.exit(5);});"
        )
        rwi = subprocess.run([node_bin, "-e", js_io, wi1["output_path"]], capture_output=True, timeout=15)
        assert rwi.returncode == 0, f"wasm io fail rc={rwi.returncode} err={rwi.stderr!r}"
        assert rwi.stdout == exp_frame, f"wasm frame mismatch: {rwi.stdout!r} != {exp_frame!r}"

        # 4. AArch64 pure-compute cases
        a_cases = [
            ("add_two", "19,23", 42),
            ("clamp_diff", "50,20", 30),
            ("score", "15,5", 37),
            ("fib_iter", "10", 55),
            ("sum_odd_until", "20,10", 25),
            ("check_fnv1a_256", str(exp_fnv256), 1),
            ("check_crc32_64", str(exp_crc64), 1),
        ]
        for entry, arg_str, expected_rc in a_cases:
            a1 = run_lower(gs_file, "aarch64-linux-elf64", p1, entry=entry, args=arg_str)
            a2 = run_lower(gs_file, "aarch64-linux-elf64", p2, entry=entry, args=arg_str)
            assert a1["sha256"] == a2["sha256"]
            ra = subprocess.run([qemu_bin, a1["output_path"]], capture_output=True, timeout=10)
            assert ra.returncode == expected_rc, f"aarch64 {entry}({arg_str}): {ra.returncode} != {expected_rc}"

        # 5. AArch64 linear-memory & real SYS_write(64) stdout + OOB traps (exit 139)
        ai1 = run_lower(io_file, "aarch64-linux-elf64", p1, entry="stream_hash_frame", args="256")
        ai2 = run_lower(io_file, "aarch64-linux-elf64", p2, entry="stream_hash_frame", args="256")
        assert ai1["sha256"] == ai2["sha256"]
        assert ai1["meta"]["uses_memory"] is True
        interp, dyn, needed = check_zero_libc(Path(ai1["output_path"]))
        assert (interp, dyn, needed) == (0, 0, 0), f"not zero-libc: {(interp, dyn, needed)}"
        rai = subprocess.run([qemu_bin, ai1["output_path"]], capture_output=True, timeout=10)
        assert rai.returncode == 14, f"aarch64 io wrote rc={rai.returncode}, expected 14"
        assert rai.stdout == exp_frame, f"aarch64 frame mismatch: {rai.stdout!r} != {exp_frame!r}"

        oob_fns = ["oob_read_neg", "oob_write_hi", "oob_read_u64_edge", "oob_write_stdout_edge"]
        for fn in oob_fns:
            ao = run_lower(io_file, "aarch64-linux-elf64", p1, entry=fn, args="")
            rao = subprocess.run([qemu_bin, ao["output_path"]], capture_output=True, timeout=10)
            assert rao.returncode == 139, f"aarch64 {fn}: expected OOB exit 139, got {rao.returncode}"

        # 6. Bidirectional Frame-ABI stdin -> transform -> stdout RPC (frame_rpc.gs)
        rpc_file = p1 / "frame_rpc.gs"
        rpc_file.write_text(FRAME_RPC_GS, encoding="utf-8")
        payload = b"hello-gs-multiarch-stdin-rpc!"
        req_frame = b"GSF1" + struct.pack("<I", len(payload)) + payload
        fnv_p = 0xCBF29CE484222325
        for bb in payload:
            fnv_p = ((fnv_p ^ bb) * 0x100000001B3) & ((1 << 64) - 1)
        exp_resp = b"GSR1" + struct.pack("<IQ", len(payload), fnv_p)
        bad_magic = b"BAD!" + struct.pack("<I", 2) + b"hi"
        bad_trunc = b"GSF1" + struct.pack("<I", 10) + b"short"

        wr1 = run_lower(rpc_file, "wasm32-mvp", p1)
        wr2 = run_lower(rpc_file, "wasm32-mvp", p2)
        assert wr1["sha256"] == wr2["sha256"]
        assert wr1["meta"]["uses_io_read"] is True and wr1["meta"]["uses_io_write"] is True

        js_rpc = (
            "const fs=require('fs');"
            "const buf=fs.readFileSync(process.argv[1]);"
            "const req=fs.readFileSync(0);"
            "let memRef=null; let out=Buffer.alloc(0);"
            "const imports={env:{"
            "io_read:(ptr,max)=>{const n=Math.min(req.length,max); req.copy(Buffer.from(memRef.buffer,ptr,n),0,0,n); return n;},"
            "io_write:(ptr,len)=>{out=Buffer.concat([out,Buffer.from(new Uint8Array(memRef.buffer,ptr,len))]); return len;}"
            "}};"
            "WebAssembly.instantiate(buf,imports).then(({instance})=>{"
            "const ex=instance.exports; memRef=ex.memory;"
            "const rc=Number(ex.handle_frame());"
            "if(rc===0) process.stdout.write(out);"
            "if(process.argv[2]==='trap'){let t=false; try{ex.oob_read_stdin_edge();}catch(e){t=true;} process.exit(t?139:4);}"
            "process.exit(rc);"
            "}).catch(e=>{console.error(e);process.exit(5);});"
        )
        rw_ok = subprocess.run([node_bin, "-e", js_rpc, wr1["output_path"]], input=req_frame, capture_output=True, timeout=15)
        assert rw_ok.returncode == 0 and rw_ok.stdout == exp_resp, f"wasm rpc ok fail: rc={rw_ok.returncode} out={rw_ok.stdout!r}"
        rw_bm = subprocess.run([node_bin, "-e", js_rpc, wr1["output_path"]], input=bad_magic, capture_output=True, timeout=15)
        assert rw_bm.returncode == 3, f"wasm rpc bad magic expected rc=3, got {rw_bm.returncode}"
        rw_tr = subprocess.run([node_bin, "-e", js_rpc, wr1["output_path"]], input=bad_trunc, capture_output=True, timeout=15)
        assert rw_tr.returncode == 3, f"wasm rpc trunc expected rc=3, got {rw_tr.returncode}"
        rw_oob = subprocess.run([node_bin, "-e", js_rpc, wr1["output_path"], "trap"], input=b"", capture_output=True, timeout=15)
        assert rw_oob.returncode == 139, f"wasm rpc oob expected rc=139, got {rw_oob.returncode}"

        ar1 = run_lower(rpc_file, "aarch64-linux-elf64", p1, entry="handle_frame", args="")
        ar2 = run_lower(rpc_file, "aarch64-linux-elf64", p2, entry="handle_frame", args="")
        assert ar1["sha256"] == ar2["sha256"]
        assert check_zero_libc(Path(ar1["output_path"])) == (0, 0, 0)
        ra_ok = subprocess.run([qemu_bin, ar1["output_path"]], input=req_frame, capture_output=True, timeout=10)
        assert ra_ok.returncode == 0 and ra_ok.stdout == exp_resp, f"aarch64 rpc ok fail: rc={ra_ok.returncode} out={ra_ok.stdout!r}"
        ra_bm = subprocess.run([qemu_bin, ar1["output_path"]], input=bad_magic, capture_output=True, timeout=10)
        assert ra_bm.returncode == 3, f"aarch64 rpc bad magic expected rc=3, got {ra_bm.returncode}"
        ra_tr = subprocess.run([qemu_bin, ar1["output_path"]], input=bad_trunc, capture_output=True, timeout=10)
        assert ra_tr.returncode == 3, f"aarch64 rpc trunc expected rc=3, got {ra_tr.returncode}"
        ar_oob = run_lower(rpc_file, "aarch64-linux-elf64", p1, entry="oob_read_stdin_edge", args="")
        ra_oob = subprocess.run([qemu_bin, ar_oob["output_path"]], capture_output=True, timeout=10)
        assert ra_oob.returncode == 139, f"aarch64 rpc oob expected rc=139, got {ra_oob.returncode}"

    print(
        f"PASS: GS-MULTIARCH-STDIN-FRAME-PROTOCOL-AND-CAP-REPORT "
        f"det=2/2 fail_closed=7/7 zero_libc=0/0/0 "
        f"wasm32_algo=20/20:{w1['bytes']}B:{w1['sha256_12']} "
        f"wasm32_io=14B+4traps:{wi1['bytes']}B:{wi1['sha256_12']} "
        f"wasm32_rpc=16B+2neg+oob:{wr1['bytes']}B:{wr1['sha256_12']} "
        f"aarch64_algo={len(a_cases)}/{len(a_cases)} "
        f"aarch64_io=14B+4traps:{ai1['bytes']}B:{ai1['sha256_12']} "
        f"aarch64_rpc=16B+2neg+oob:{ar1['bytes']}B:{ar1['sha256_12']} "
        f"caps_honest={cap_statuses['wasm32-mvp']}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
